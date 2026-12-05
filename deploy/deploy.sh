#!/usr/bin/env bash
# Yeni sürümü yayınlar: yedek -> app.new yükle -> 2k4n:next derle (canlıya dokunmaz) ->
# current'ı previous olarak etiketle -> atomik takas -> next'i current yap -> up -d --no-build -> doğrula.
# Kullanım: deploy/deploy.sh [--dry-run] [--force]
#   --dry-run  yerel kontroller + build + salt okunur yoklamalar; sunucuya hiçbir şey yazmaz,
#              çalışacak komutları listeler.
#   --force    açık lobi (ya da bilinmeyen lobi sayısı) varken TTY yoksa da devam eder (lobiler
#              kapanır); konteyner healthy değilken de devam eder (düzeltme yayını).
# İlk kurulum için önce deploy/bootstrap.sh çalıştırılır.
set -euo pipefail
cd "$(dirname "$0")/.."
# shellcheck source=deploy/lib.sh
. deploy/lib.sh

DRY=0
FORCE=0
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY=1 ;;
    --force) FORCE=1 ;;
    *) echo "kullanım: $0 [--dry-run] [--force]" >&2; exit 2 ;;
  esac
done

# Tek damga: yedek adı ile yazdırılan geri alma komutu asla ayrışmaz.
STAMP=$(date +%Y%m%d-%H%M%S)
BACKUP="$ROOT/app.yedek-$STAMP"
SHA=$(git rev-parse --short HEAD)
BUILD="docker build -t 2k4n:next $ROOT/app.new"
# Coolify's nightly forced Docker cleanup can drop our image tags (2k4n:current/previous) while the
# container keeps running, so "previous" is taken from the image the live container actually runs.
KEEP_PREV='docker tag "$(docker inspect -f "{{.Image}}" 2k4n)" 2k4n:previous'
PROMOTE="docker tag 2k4n:next 2k4n:current"
UP="docker compose -f $COMPOSE up -d --no-build"
# If 2k4n:previous is missing (e.g. pruned overnight), rebuild from the restored backup instead.
ROLLBACK="ssh $HOST 'cd $ROOT && test -d app.yedek-$STAMP && rm -rf app && cp -a app.yedek-$STAMP app && { { docker tag 2k4n:previous 2k4n:current && $UP; } || docker compose -f $COMPOSE up -d --build; }'"

print_rollback() {
  cat >&2 <<EOF

##########################################################################
# GERİ ALMA (yedek app klasörünü ve 2k4n:previous imajını geri koyar; derleme yok).
#   Sadece takas yapıldıktan sonra geçerlidir; hata mesajı canlı sitenin
#   DEĞİŞMEDİĞİNİ söylüyorsa ÇALIŞTIRMA:
#   $ROLLBACK
##########################################################################
EOF
}

# ---- 1. yerel ---------------------------------------------------------------------------------
local_checks "$DRY"
release_summary

# ---- 2. salt okunur yoklama -------------------------------------------------------------------
say "Sunucu yoklaması (salt okunur)"
remote bash -s -- "$ROOT" "$BACKUP" "$CONTAINER" "$FORCE" <<'EOF' || probe_failed "$DRY"
set -e
root="$1"; backup="$2"; c="$3"; force="$4"
[ -d "$root/app" ] || { echo "$root/app yok (ilk kurulum için deploy/bootstrap.sh)" >&2; exit 1; }
[ -f "$root/compose.yaml" ] || { echo "$root/compose.yaml yok" >&2; exit 1; }
# Not the 2k4n:current tag: Coolify's nightly cleanup may remove it. The running container's image is what matters.
img=$(docker inspect -f '{{.Image}}' "$c" 2>/dev/null) || { echo "konteyner $c yok (ilk kurulum için deploy/bootstrap.sh)" >&2; exit 1; }
docker image inspect "$img" >/dev/null 2>&1 || { echo "konteyner $c imajı ($img) yok" >&2; exit 1; }
for leftover in "$root/app.new" "$root/app.old-tmp"; do
  [ ! -e "$leftover" ] || { echo "artık $leftover var; elle incele ve kaldır" >&2; exit 1; }
done
[ ! -e "$backup" ] || { echo "yedek $backup zaten var" >&2; exit 1; }
health=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$c" 2>/dev/null || echo missing)
if [ "$health" != healthy ]; then
  if [ "$force" = 1 ]; then
    echo "UYARI: konteyner $c durumu: $health (--force ile devam)" >&2
  else
    echo "konteyner $c durumu: $health, healthy değil (düzeltme yayını için --force)" >&2; exit 1
  fi
else
  echo "tamam: app ve konteyner imajı var, artık yok, yedek adı boş, konteyner $c healthy"
fi
EOF

LOBBIES=$(lobby_count)
if [ "$LOBBIES" = "?" ]; then
  echo "Açık lobi: BİLİNMİYOR (health hiçbir yoldan okunamadı); açık lobi var sayılıyor."
  ASK="Açık lobi sayısı bilinmiyor, açık lobiler kapanabilir. Devam? (e/h) "
elif [ "$LOBBIES" -gt 0 ]; then
  echo "Açık lobi: $LOBBIES"
  ASK="$LOBBIES açık lobi kapanacak, devam? (e/h) "
else
  echo "Açık lobi: 0"
  ASK=""
fi

echo
echo "Yedek klasörü : $BACKUP"
echo "Kaynak arşivi : $ROOT/src/2k4n-$SHA.tar"
print_rollback

SWAP_SCRIPT='set -e
root="$1"
[ -n "$root" ] || exit 20
cd "$root" || exit 20
mv app app.old-tmp || exit 21
if ! mv app.new app; then
  echo "ikinci mv başarısız; önceki app geri konuyor" >&2
  mv app.old-tmp app || exit 23
  exit 22
fi
rm -rf app.old-tmp || exit 24
echo "takas edildi"'

if [ "$DRY" = 1 ]; then
  if [ -n "$ASK" ]; then
    echo "Gerçek çalıştırmada sorulacak: \"$ASK\" (TTY yoksa --force gerekir)"
  fi
  say "PROVA: çalışacak sunucu komutları (hiçbir şey yazılmadı)"
  cat <<EOF
1. ssh $HOST "cp -a $APP $BACKUP && diff -rq $APP $BACKUP"
2. tar -cf - ${RELEASE_FILES[*]} | ssh $HOST "$(upload_release_cmd "$ROOT/app.new")"
3. ssh $HOST "$KEEP_PREV"
   (başarısızsa: uyarı verilir ve devam edilir; geri alma yedekten derler)
4. ssh $HOST "$BUILD"
   (başarısızsa: app.new silinir, canlı site DEĞİŞMEZ, çıkılır)
5. ssh $HOST bash -s -- $ROOT <<'SWAP'
$(printf '%s\n' "$SWAP_SCRIPT" | sed 's/^/   /')
   SWAP
6. ssh $HOST "$PROMOTE"
7. ssh $HOST "$UP"
8. konteyner healthy bekle; GET $SITE/2k4n/ (200), $SITE/2k4n/health (ok:true),
   $SITE/2k4n/socket.io/?EIO=4&transport=polling (200)
9. git archive --format=tar HEAD | ssh $HOST "mkdir -p $ROOT/src && cat > $ROOT/src/2k4n-$SHA.tar.part && mv $ROOT/src/2k4n-$SHA.tar.part $ROOT/src/2k4n-$SHA.tar"
EOF
  say "PROVA bitti; sunucuya hiçbir şey yazılmadı."
  exit 0
fi

if [ -n "$ASK" ] && [ "$FORCE" != 1 ]; then
  if [ -t 0 ]; then
    read -r -p "$ASK" ans
    case "$ans" in e|E) ;; *) echo "Vazgeçildi; hiçbir şey yazılmadı."; exit 1 ;; esac
  else
    die "açık lobi olabilir (sayı: $LOBBIES) ve TTY yok; devam için --force ver. Hiçbir şey yazılmadı."
  fi
fi

# ---- 3. sunucuya yazma ------------------------------------------------------------------------
# Takas betiği çıkış kodları: 20/21 hiçbir şey değişmedi, 22 ikinci mv başarısız ve eski app geri
# kondu, 23 geri koyma da başarısız (app YOK!), 24 takas tamam ama app.old-tmp silinemedi.
no_rollback_needed() { echo "Canlı site DEĞİŞMEDİ; geri alma komutu gerekmez." >&2; }
drop_new() { remote "rm -rf $ROOT/app.new" >/dev/null 2>&1 || echo "$ROOT/app.new silinemedi; elle sil." >&2; }

say "Yedek -> $BACKUP"
if ! remote "cp -a $APP $BACKUP && diff -rq $APP $BACKUP"; then
  echo "YEDEK BAŞARISIZ - canlı site değişmedi. Geri alma komutunu ÇALIŞTIRMA." >&2
  echo "Yarım kalmış $BACKUP olabilir; tekrar denemeden önce elle sil (rm -rf $BACKUP)." >&2
  exit 1
fi

say "Yükleme -> $ROOT/app.new"
if ! upload_release "$ROOT/app.new"; then
  echo "YÜKLEME BAŞARISIZ - yarım $ROOT/app.new siliniyor" >&2
  drop_new; no_rollback_needed
  exit 1
fi

# Tag the live image before the build can move tags off it. If Coolify's cleanup already removed
# it from the image store (the container still runs), go on: the rollback then rebuilds from the backup.
say "Önceki imaj -> 2k4n:previous"
if ! remote "$KEEP_PREV"; then
  echo "UYARI: çalışan imaj etiketlenemedi (Coolify temizliği silmiş olabilir); geri alma yedekten derleyecek." >&2
fi

say "Derleme (canlıya dokunmaz): $BUILD"
if ! remote "$BUILD"; then
  echo "DERLEME BAŞARISIZ - $ROOT/app.new siliniyor." >&2
  drop_new; no_rollback_needed
  echo "Kullanılmayan yedek: $BACKUP (istersen sil)." >&2
  exit 1
fi

say "Atomik takas"
rc=0
printf '%s\n' "$SWAP_SCRIPT" | remote bash -s -- "$ROOT" || rc=$?
case "$rc" in
  0) ;;
  20|21) echo "TAKAS BAŞARISIZ (hiç taşıma yapılmadı) - eski app duruyor." >&2
         drop_new; no_rollback_needed; exit 1 ;;
  22) echo "TAKAS BAŞARISIZ - önceki app otomatik geri kondu." >&2; no_rollback_needed
      echo "Tekrar denemeden önce $ROOT/app.new elle silinmeli." >&2; exit 1 ;;
  23) echo "KRİTİK: takas da geri koyma da başarısız - $APP YOK. Hemen çalıştır:" >&2
      echo "  ssh $HOST 'cd $ROOT && mv app.old-tmp app'" >&2; exit 1 ;;
  24) echo "Takas tamam (YENİ app yerinde); sadece $ROOT/app.old-tmp silinemedi, elle sil." >&2 ;;
  *) echo "TAKAS DURUMU BİLİNMİYOR (ssh çıkış $rc). Elle bak: ls $ROOT (app, app.new, app.old-tmp)." >&2
     print_rollback; exit 1 ;;
esac

say "Yeni imaj -> 2k4n:current, başlat: $UP"
if ! remote "$PROMOTE && $UP"; then
  echo "etiketleme ya da compose up BAŞARISIZ (app klasörü yeni sürüm). Geri almak için:" >&2
  print_rollback
  exit 1
fi

# ---- 4. doğrulama (otomatik geri alma yok; komut yazdırılır) ----------------------------------
say "Doğrulama"
fail=0
wait_healthy || fail=1
verify_site || fail=1
if [ "$fail" = 1 ]; then
  echo "YAYIN SONRASI KONTROL BAŞARISIZ (yeni sürüm canlıda). Geri almak için:" >&2
  print_rollback
  exit 1
fi

# ---- 5. kaynak arşivi -------------------------------------------------------------------------
source_archive "$SHA"

say "Yayınlandı. Yedek: $BACKUP"
print_rollback
