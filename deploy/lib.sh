# Shared helpers for deploy/bootstrap.sh and deploy/deploy.sh. Source it; do not run it.
# Only files and health numbers are handled here; nothing user-related is ever printed.

HOST="${TWOK4N_HOST:-root@167.104.161.17}"
SSH_OPTS=(-o BatchMode=yes -o ConnectTimeout=15)
SITE="https://etenoz.com"
ROOT=/opt/2k4n
APP="$ROOT/app"
COMPOSE="$ROOT/compose.yaml"
CONTAINER=2k4n
TRAEFIK_DYNAMIC=/data/coolify/proxy/dynamic
TRAEFIK_FILE="$TRAEFIK_DYNAMIC/2k4n.yaml"

# Release = exactly what the server-side `docker compose build` needs (context: $APP).
RELEASE_FILES=(Dockerfile .dockerignore package.json package-lock.json server dist)

say() { printf '\n==> %s\n' "$*"; }
die() { echo "HATA: $*" >&2; exit 1; }
remote() { ssh "${SSH_OPTS[@]}" "$HOST" "$@"; }

# probe_failed <dry>: a read-only probe failed. Real run stops; dry-run notes it and keeps listing.
probe_failed() {
  if [ "$1" = 1 ]; then
    echo "PROVA NOTU: yoklama başarısız; gerçek çalıştırma burada dururdu (hiçbir şey yazmadan)." >&2
  else
    die "yoklama başarısız; sunucuya hiçbir şey yazılmadı."
  fi
}

# Node on Windows Git Bash is often not on PATH.
if ! command -v npm >/dev/null 2>&1 && [ -d "/c/Program Files/nodejs" ]; then
  export PATH="/c/Program Files/nodejs:$PATH"
fi

# local_checks <dry:0|1>: clean git tree (dry-run only warns), npm test, npm run build.
local_checks() {
  local dry="$1"
  say "Yerel kontroller"
  if [ -n "$(git status --porcelain)" ]; then
    if [ "$dry" = 1 ]; then
      echo "UYARI: git ağacı temiz değil (prova olduğu için devam ediliyor):" >&2
      git status --short >&2
    else
      echo "git ağacı temiz değil; önce commit et (kaynak arşivi yayınla aynı olmalı):" >&2
      git status --short >&2
      exit 1
    fi
  fi
  npm test
  npm run build
  [ -f dist/index.html ] || die "build sonrası dist/index.html yok"
  local f
  for f in "${RELEASE_FILES[@]}"; do
    [ -e "$f" ] || die "release dosyası eksik: $f"
  done
}

# pack_release: tar stream of the release on stdout (root-owned, so uid 1000 only reads).
pack_release() {
  tar --owner=0 --group=0 --numeric-owner -cf - "${RELEASE_FILES[@]}"
}

release_summary() {
  local bytes
  bytes=$(pack_release | wc -c | tr -d ' ')
  echo "Release içeriği: ${RELEASE_FILES[*]} (tar ${bytes} bayt)"
}

# upload_release_cmd <dest>: the remote command upload_release runs (also printed in dry-run).
upload_release_cmd() {
  local dest="$1"
  echo "mkdir $dest && tar -C $dest -xf - && chmod -R u=rwX,go=rX $dest && test -f $dest/Dockerfile && test -f $dest/dist/index.html"
}

# upload_release <dest>: dest must NOT exist (mkdir without -p refuses to reuse it).
upload_release() {
  local dest="$1"
  pack_release | remote "$(upload_release_cmd "$dest")"
}

# wait_healthy: polls the container health (read-only) for up to ~3 minutes.
wait_healthy() {
  remote bash -s -- "$CONTAINER" <<'EOF'
c="$1"
for _ in $(seq 1 60); do
  s=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$c" 2>/dev/null || echo missing)
  case "$s" in
    healthy) echo "konteyner $c: healthy"; exit 0 ;;
    unhealthy) echo "konteyner $c: unhealthy" >&2; exit 1 ;;
  esac
  sleep 3
done
echo "konteyner $c: zaman aşımı (son durum: $s)" >&2
exit 1
EOF
}

parse_lobbies() { sed -n 's/.*"lobbies":\([0-9][0-9]*\).*/\1/p' | head -n 1; }

# lobby_count: open lobby count from the public /2k4n/health; if that is unreachable or
# unparseable, a read-only `docker exec` of the same endpoint inside the container.
# Prints a number, or "?" when both fail (callers must treat "?" as "maybe > 0").
lobby_count() {
  local body n=""
  if body=$(curl -fsS --max-time 10 "$SITE/2k4n/health" 2>/dev/null); then
    n=$(printf '%s' "$body" | parse_lobbies)
  fi
  if [ -z "$n" ]; then
    echo "Not: $SITE/2k4n/health okunamadı; konteyner içinden okunuyor (salt okunur docker exec)." >&2
    body=$(remote "docker exec $CONTAINER node -e \"fetch('http://127.0.0.1:4300/2k4n/health').then(r=>r.text()).then(console.log)\"" 2>/dev/null) || body=""
    n=$(printf '%s' "$body" | parse_lobbies)
  fi
  echo "${n:-?}"
}

# verify_site: /2k4n/ 200, health ok:true, socket.io polling 200. Returns 1 on any failure.
verify_site() {
  local fail=0 code hout hcode body
  code=000
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$SITE/2k4n/" || true)
    [ "$code" = 200 ] && break
    sleep 3
  done
  echo "GET $SITE/2k4n/ -> $code"
  [ "$code" = 200 ] || fail=1

  hout=$(curl -s --max-time 10 -w '\n%{http_code}' "$SITE/2k4n/health" || true)
  hcode=${hout##*$'\n'}
  body=${hout%$'\n'*}
  echo "GET $SITE/2k4n/health -> $hcode $body"
  { [ "$hcode" = 200 ] && printf '%s' "$body" | grep -q '"ok":true'; } || fail=1

  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$SITE/2k4n/socket.io/?EIO=4&transport=polling" || true)
  echo "GET $SITE/2k4n/socket.io/?EIO=4&transport=polling -> $code"
  [ "$code" = 200 ] || fail=1
  return "$fail"
}

# source_archive <sha>: git archive of HEAD to $ROOT/src/2k4n-<sha>.tar (after a successful deploy).
source_archive() {
  local tarf="$ROOT/src/2k4n-$1.tar"
  say "Kaynak arşivi -> $tarf"
  if git archive --format=tar HEAD | remote "mkdir -p $ROOT/src && cat > $tarf.part && mv $tarf.part $tarf"; then
    echo "arşivlendi"
  else
    echo "UYARI: kaynak arşivi yazılamadı; yayının kendisi başarılı." >&2
  fi
}
