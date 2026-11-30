#!/usr/bin/env bash
# İlk kurulum (bir kez): /opt/2k4n + compose.yaml + app (ilk sürüm) -> compose up -d --build ->
# konteyner healthy -> EN SON Traefik dosyası -> https://etenoz.com/2k4n/health doğrula.
# Var olan hiçbir şeyin üzerine yazmaz: hedeflerden biri varsa durur.
# Kullanım: deploy/bootstrap.sh [--dry-run]
#   --dry-run  yerel kontroller + build + salt okunur yoklamalar; sunucuya hiçbir şey yazmaz,
#              çalışacak komutları listeler.
set -euo pipefail
cd "$(dirname "$0")/.."
# shellcheck source=deploy/lib.sh
. deploy/lib.sh

DRY=0
case "${1:-}" in
  "") ;;
  --dry-run) DRY=1 ;;
  *) echo "kullanım: $0 [--dry-run]" >&2; exit 2 ;;
esac
[ $# -le 1 ] || { echo "kullanım: $0 [--dry-run]" >&2; exit 2; }

SHA=$(git rev-parse --short HEAD)
UP="docker compose -f $COMPOSE up -d --build"
[ -f deploy/compose.yaml ] || die "deploy/compose.yaml yok"
[ -f deploy/traefik-2k4n.yaml ] || die "deploy/traefik-2k4n.yaml yok"

# ---- 1. yerel ---------------------------------------------------------------------------------
local_checks "$DRY"
release_summary

# ---- 2. salt okunur yoklama -------------------------------------------------------------------
say "Sunucu yoklaması (salt okunur)"
remote bash -s -- "$ROOT" "$TRAEFIK_DYNAMIC" "$TRAEFIK_FILE" "$CONTAINER" <<'EOF' || probe_failed "$DRY"
set -e
root="$1"; dyn="$2"; tf="$3"; c="$4"
bad=0
[ ! -e "$root" ] || { echo "$root zaten var" >&2; bad=1; }
for f in "$tf" "$tf.part"; do
  [ ! -e "$f" ] || { echo "$f zaten var" >&2; bad=1; }
done
[ -d "$dyn" ] || { echo "$dyn yok" >&2; bad=1; }
if docker inspect "$c" >/dev/null 2>&1; then echo "konteyner $c zaten var" >&2; bad=1; fi
if docker image inspect 2k4n:current >/dev/null 2>&1; then echo "imaj 2k4n:current zaten var" >&2; bad=1; fi
docker network inspect coolify >/dev/null 2>&1 || { echo "coolify ağı yok" >&2; bad=1; }
docker compose version >/dev/null 2>&1 || { echo "docker compose yok" >&2; bad=1; }
[ "$bad" = 0 ] || exit 1
echo "tamam: $root yok, Traefik dosyası yok, konteyner/imaj yok, coolify ağı ve docker compose var"
EOF

if [ "$DRY" = 1 ]; then
  say "PROVA: çalışacak sunucu komutları (hiçbir şey yazılmadı)"
  cat <<EOF
1. ssh $HOST "mkdir $ROOT"
2. ssh $HOST "set -C; cat > $COMPOSE"   < deploy/compose.yaml
3. tar -cf - ${RELEASE_FILES[*]} | ssh $HOST "$(upload_release_cmd "$APP")"
4. ssh $HOST "$UP"
5. konteyner $CONTAINER healthy olana kadar bekle (en çok ~3 dk); olmazsa Traefik dosyası KONMAZ
6. ssh $HOST "set -C; cat > $TRAEFIK_FILE.part && mv -n $TRAEFIK_FILE.part $TRAEFIK_FILE"   < deploy/traefik-2k4n.yaml
7. GET $SITE/2k4n/ (200), $SITE/2k4n/health (ok:true), $SITE/2k4n/socket.io/?EIO=4&transport=polling (200)
8. git archive --format=tar HEAD | ssh $HOST "mkdir -p $ROOT/src && cat > $ROOT/src/2k4n-$SHA.tar.part && mv $ROOT/src/2k4n-$SHA.tar.part $ROOT/src/2k4n-$SHA.tar"
EOF
  say "PROVA bitti; sunucuya hiçbir şey yazılmadı."
  exit 0
fi

# ---- 3. sunucuya yazma ------------------------------------------------------------------------
UNDO="ssh $HOST 'docker compose -f $COMPOSE down --rmi local; rm -rf $ROOT'"

say "Klasör + compose.yaml -> $ROOT"
remote "mkdir $ROOT" || die "$ROOT oluşturulamadı (Traefik'e dokunulmadı)."
remote "set -C; cat > $COMPOSE" < deploy/compose.yaml || die "compose.yaml yazılamadı. Temizlik: ssh $HOST 'rm -rf $ROOT'"

say "İlk sürüm -> $APP"
upload_release "$APP" || die "yükleme başarısız. Temizlik: ssh $HOST 'rm -rf $ROOT'"

say "Derle ve başlat: $UP"
remote "$UP" || die "compose up başarısız; Traefik dosyası KONMADI (site kapalı). Temizlik: $UNDO"

say "Konteyner sağlığı bekleniyor"
wait_healthy || die "konteyner healthy olmadı; Traefik dosyası KONMADI. Log: ssh $HOST 'docker logs --tail 50 $CONTAINER'. Temizlik: $UNDO"

say "Traefik dosyası -> $TRAEFIK_FILE (en son adım)"
remote "set -C; cat > $TRAEFIK_FILE.part && mv -n $TRAEFIK_FILE.part $TRAEFIK_FILE && test ! -e $TRAEFIK_FILE.part" < deploy/traefik-2k4n.yaml \
  || die "Traefik dosyası yazılamadı. Elle bak: ls $TRAEFIK_DYNAMIC"

say "Doğrulama"
if ! verify_site; then
  echo "DOĞRULAMA BAŞARISIZ. Siteyi kapatmak için Traefik dosyasını kaldır:" >&2
  echo "  ssh $HOST 'rm $TRAEFIK_FILE'" >&2
  echo "Tamamen geri almak için ardından: $UNDO" >&2
  exit 1
fi

source_archive "$SHA"

say "Kurulum tamam: $SITE/2k4n/  (sonraki sürümler: deploy/deploy.sh)"
