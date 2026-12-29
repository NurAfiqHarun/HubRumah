#!/usr/bin/env bash
# Hantar versi Hub Rumah dari GitHub ke Apps Script tanpa menampal fail.
# Dijalankan dalam Google Cloud Shell (https://shell.cloud.google.com). Lihat README, bahagian "Kemas kini versi".
#   kemas-kini.sh          hantar versi terbaharu
#   kemas-kini.sh semak    bandingkan sahaja, tiada apa-apa diubah
#   kemas-kini.sh balik    kembalikan app kepada versi sebelum kemas kini terakhir
#   kemas-kini.sh auto     sediakan kunci untuk kemas kini automatik selepas merge
# Script ID, pautan app dan log masuk disimpan dalam $HOME sahaja, bukan dalam repo.
# Aliran kerja GitHub (.github/workflows/kemas-kini-app.yml) menjalankan skrip yang sama dengan kunci itu dalam HUB_KUNCI.
set -euo pipefail
umask 077

SUMBER="${HUB_SUMBER:-https://raw.githubusercontent.com/NurAfiqHarun/HubRumah/HEAD}"
RUMAH="${HUB_FOLDER:-$HOME/.hubrumah}"
TETAPAN="$RUMAH/tetapan"
CLASP_VERSI="3.4.1"
MOD="${1:-kemas}"
KUNCI="${HUB_KUNCI:-}"; unset HUB_KUNCI

kata() { printf '%s\n' "$@"; }
gagal() {
  printf '\n❌ %s\n' "$*" >&2
  [ -z "${GITHUB_ACTIONS:-}" ] || printf '::error::%s\n' "$*" >&2
  exit 1
}
tanya() { [ -z "$KUNCI" ] || gagal "Kunci automatik tidak lengkap."; local j=''; read -r -p "$1" j </dev/tty || gagal "Tiada jawapan. Tiada apa-apa diubah."; printf '%s' "$j"; }
baca() { [ -f "$TETAPAN" ] && sed -n "s/^$1=//p" "$TETAPAN" | tail -1 || true; }
simpan() {
  touch "$TETAPAN"
  { grep -v "^$1=" "$TETAPAN" || true; printf '%s=%s\n' "$1" "$2"; } > "$TETAPAN.baru"
  mv "$TETAPAN.baru" "$TETAPAN"
}
clasp() { "${HUB_CLASP:-$RUMAH/clasp/node_modules/.bin/clasp}" "$@"; }
versi() { grep -oE "(VERSI_CODE_|VERSI_MODUL_|VERSI_UI) *= *'[^']+'" "$1" | head -1 | sed "s/.*'\(.*\)'/\1/" || true; }
# Sama isi, tanpa mengira jenis baris baharu atau baris kosong di hujung
sama() { node -e '
  const b = f => require("fs").readFileSync(f, "utf8").replace(/\r/g, "").trimEnd();
  process.exit(b(process.argv[1]) === b(process.argv[2]) ? 0 : 1);' "$1" "$2"; }

case "$MOD" in kemas|semak|balik|auto) ;; *) gagal "Pilihan tidak dikenali: $MOD (guna: semak, balik, auto, atau kosong)";; esac
mkdir -p "$RUMAH"
setuju() { [ -n "$KUNCI" ] || [ "$(tanya "$1 Taip ya: ")" = ya ] || gagal "Dibatalkan. Tiada apa-apa diubah."; }

# Mod automatik: kunci mengandungi log masuk, Script ID dan pautan. Setiap nilai disembunyikan daripada log awam GitHub.
if [ -n "$KUNCI" ]; then
  HUB_K="$KUNCI" node -e '
    const fs = require("fs"), [rumah, tetapan] = process.argv.slice(1);
    let k; try { k = JSON.parse(Buffer.from(process.env.HUB_K.replace(/\s/g, ""), "base64").toString("utf8")); } catch (e) { process.exit(1); }
    if (!k || !k.s || !k.d || !k.l) process.exit(1);
    const sembunyi = v => { if (v && typeof v === "object") Object.values(v).forEach(sembunyi);
      else if (typeof v === "string" && v.length > 7) console.log("::add-mask::" + v); };
    if (process.env.GITHUB_ACTIONS) sembunyi(k);
    fs.writeFileSync(rumah + "/.clasprc.json", JSON.stringify(k.l), { mode: 0o600 });
    fs.writeFileSync(tetapan, "SKRIP=" + k.s + "\nDEPLOY=" + k.d + "\n", { mode: 0o600 });
  ' "$HOME" "$TETAPAN" || gagal "Kunci automatik tidak sah. Jalankan skrip ini dengan 'auto' dalam Cloud Shell untuk mendapatkan kunci baharu."
fi

# 1. clasp dan log masuk
command -v node >/dev/null || gagal "Node.js tiada. Jalankan skrip ini dalam Google Cloud Shell."
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ] || gagal "Node.js 20 atau lebih baharu diperlukan."
if [ -z "${HUB_CLASP:-}" ] && [ "$(clasp --version 2>/dev/null || true)" != "$CLASP_VERSI" ]; then
  kata "Memasang clasp (sekali sahaja)…"
  npm install --silent --no-fund --no-audit --prefix "$RUMAH/clasp" "@google/clasp@$CLASP_VERSI" || gagal "clasp gagal dipasang."
fi
if ! clasp --json show-authorized-user 2>/dev/null | grep -q '"loggedIn": true'; then
  [ -z "$KUNCI" ] || gagal "Log masuk Google sudah tamat atau dibatalkan. Jalankan skrip ini dengan 'auto' dalam Cloud Shell untuk mendapatkan kunci baharu."
  kata "" "Log masuk Google (sekali sahaja), dengan akaun pemilik skrip:"
  kata "  1. Buka pautan di bawah, pilih akaun dan tekan Allow."
  kata "  2. Browser akan memaparkan halaman 'localhost' yang gagal dibuka. Itu normal."
  kata "  3. Salin alamat PENUH halaman itu dari bar alamat, tampal di sini dan tekan Enter."
  kata "     Alamat itu rahsia. Jangan hantar kepada sesiapa." ""
  clasp login --no-localhost </dev/tty || gagal "Log masuk tidak berjaya. Jalankan arahan ini sekali lagi."
fi

# 2. Projek dan pautan app
SKRIP="$(baca SKRIP)"
if [ -z "$SKRIP" ]; then
  SKRIP="$(tanya 'Script ID (Apps Script > Project Settings > IDs): ' | tr -d '[:space:]')"
  [[ "$SKRIP" =~ ^[A-Za-z0-9_-]{30,}$ ]] || gagal "Script ID tidak sah."
fi
KERJA="$(mktemp -d)"; trap 'rm -rf "$KERJA"' EXIT
mkdir "$KERJA/projek" "$KERJA/baharu"; cd "$KERJA/projek"
kata "Memuat turun kod semasa dari Apps Script…"
clasp clone-script "$SKRIP" >"$KERJA/log" 2>&1 || { cat "$KERJA/log" >&2
  gagal "Projek tidak dapat dibaca. Semak Script ID, akaun Google, dan hidupkan Apps Script API di https://script.google.com/home/usersettings"; }
simpan SKRIP "$SKRIP"
for f in Code.js Modul.js Index.html appsscript.json; do [ -f "$f" ] || gagal "$f tiada dalam projek itu. Ini mungkin bukan projek Hub Rumah."; done

# Tetapan web app dibaca daripada appsscript.json. Jika tiada, deploy melalui clasp boleh mematikan pautan app.
node -e '
  const w = JSON.parse(require("fs").readFileSync("appsscript.json", "utf8")).webapp || {};
  process.exit(w.access === "ANYONE_ANONYMOUS" && w.executeAs === "USER_DEPLOYING" ? 0 : 1);
' || gagal "appsscript.json tidak menetapkan web app sebagai Execute as: Me dan Access: Anyone. Tiada apa-apa diubah. Hantar mesej ini kepada Claude."

senarai() { clasp --json list-deployments 2>"$KERJA/log" || { cat "$KERJA/log" >&2; gagal "Senarai deployment tidak dapat dibaca."; }; }
versiDeploy() { node -e '
  const d = JSON.parse(require("fs").readFileSync(0, "utf8")).find(x => x.deploymentId === process.argv[1]);
  if (!d || !d.versionNumber) process.exit(1); console.log(process.argv[2] ? d.description || "" : d.versionNumber);' "$@"; }
SENARAI="$(senarai)"
DEPLOY="$(baca DEPLOY)"
if [ -z "$DEPLOY" ]; then
  PAUTAN="$(tanya 'Pautan app anda (berakhir dengan /exec): ' | tr -d '[:space:]')"
  [[ "$PAUTAN" =~ ^https://script\.google\.com/.*/s/([A-Za-z0-9_-]+)/exec$ ]] || gagal "Pautan mesti bermula dengan https://script.google.com/ dan berakhir dengan /exec."
  DEPLOY="${BASH_REMATCH[1]}"
fi
LAMA="$(versiDeploy "$DEPLOY" <<<"$SENARAI")" || gagal "Pautan app itu bukan milik projek ini."
simpan DEPLOY "$DEPLOY"
# Penerangan deployment mencatat versi sebelumnya, supaya Cloud Shell dan GitHub berkongsi maklumat yang sama
CATATAN="$(versiDeploy "$DEPLOY" catatan <<<"$SENARAI")"

pasang() {  # $1 = penerangan, $2 = nombor versi (pilihan)
  clasp update-deployment "$DEPLOY" -d "$1" ${2:+-V "$2"} >"$KERJA/log" 2>&1 || { cat "$KERJA/log" >&2; return 1; }
}

if [ "$MOD" = auto ]; then
  [ -f "$HOME/.clasprc.json" ] || gagal "Fail log masuk tidak dijumpai."
  kata "" "Kunci di bawah ialah RAHSIA. Ia boleh mengubah projek Apps Script dalam akaun Google anda." \
    "Salin semua teks antara dua garisan, dan tampal HANYA sebagai secret HUB_KUNCI di GitHub." "" "----------"
  node -e '
    const l = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")), [s, d] = process.argv.slice(2);
    console.log(Buffer.from(JSON.stringify({ s, d, l })).toString("base64"));' "$HOME/.clasprc.json" "$SKRIP" "$DEPLOY"
  kata "----------" ""
  tanya "Sudah disimpan di GitHub? Tekan Enter untuk memadam kunci dari skrin. " >/dev/null
  printf '\033[H\033[2J\033[3J'
  kata "✅ Selesai. App akan dikemas kini sendiri selepas PR di-merge."
  exit 0
fi

# 3. Kembali ke versi sebelumnya
if [ "$MOD" = balik ]; then
  DULU="$(sed -n 's/.*(sebelum: \([0-9][0-9]*\)).*/\1/p' <<<"$CATATAN")"
  [ -n "$DULU" ] || gagal "Tiada versi sebelumnya yang direkod untuk deployment $LAMA, atau app sudah dikembalikan."
  setuju "Kembalikan app dari deployment $LAMA ke $DULU? Data tidak berubah."
  pasang "Hub Rumah (dikembalikan)" "$DULU" || gagal "Tidak dapat dikembalikan."
  kata "" "✅ App kembali ke deployment $DULU. Muat semula app di telefon."
  exit 0
fi

# 4. Ambil versi GitHub dan semak
kata "Memuat turun versi GitHub…"
for f in Code.gs Modul.gs Index.html; do curl -fsSL --retry 3 "$SUMBER/$f" -o "$KERJA/baharu/$f" || gagal "$f tidak dapat dimuat turun dari GitHub."; done
B="$KERJA/baharu"; V="$(versi "$B/Code.gs")"
[ -n "$V" ] && [ "$(versi "$B/Modul.gs")" = "$V" ] && [ "$(versi "$B/Index.html")" = "$V" ] || gagal "Nombor versi tiga fail di GitHub tidak sama. Tiada apa-apa diubah."
for f in Code Modul; do cp "$B/$f.gs" "$KERJA/$f.js"; node --check "$KERJA/$f.js" || gagal "$f.gs ada ralat sintaks. Tiada apa-apa diubah."; done

kata "" "Dalam Apps Script : $(versi Code.js)" "Di GitHub         : $V"
BEZA=0
for p in Code.js:Code.gs Modul.js:Modul.gs Index.html:Index.html; do
  if sama "${p%%:*}" "$B/${p##*:}"; then kata "  ${p##*:}: sama"; else kata "  ${p##*:}: berbeza"; BEZA=1; fi
done
[ "$MOD" = semak ] && { kata "" "Semakan sahaja. Tiada apa-apa diubah."; exit 0; }
if [ "$BEZA" = 0 ] && [[ "$CATATAN" == "Hub Rumah $V" || "$CATATAN" == "Hub Rumah $V (sebelum:"* ]]; then kata "" "✅ App sudah menggunakan versi terkini."; exit 0; fi
[ "$BEZA" = 1 ] || kata "" "Kod sudah sama, tetapi skrip ini belum pernah men-deploy versi ini."
setuju "Hantar versi $V ke app anda sekarang?"

# 5. Simpan salinan, hantar dan deploy pada pautan yang sama
SALINAN="$RUMAH/salinan/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$SALINAN"; cp Code.js Modul.js Index.html appsscript.json "$SALINAN/"
if [ "$BEZA" = 1 ]; then
  cp "$B/Code.gs" Code.js; cp "$B/Modul.gs" Modul.js; cp "$B/Index.html" Index.html
  kata "Menghantar kod…"
  clasp push >"$KERJA/log" 2>&1 || { cat "$KERJA/log" >&2; gagal "Kod gagal dihantar. App masih menggunakan versi lama."; }
  # Baca semula: pastikan kod benar-benar sampai sebelum app ditukar
  mkdir "$KERJA/semula"
  (cd "$KERJA/semula" && clasp clone-script "$SKRIP" >"$KERJA/log" 2>&1) || gagal "Kod tidak dapat disahkan. App masih menggunakan versi lama."
  for p in Code.js:Code.gs Modul.js:Modul.gs Index.html:Index.html; do
    sama "$KERJA/semula/${p%%:*}" "$B/${p##*:}" || gagal "${p##*:} tidak sampai sepenuhnya. App masih menggunakan versi lama. Jalankan arahan ini sekali lagi."
  done
fi
kata "Men-deploy…"
pasang "Hub Rumah $V (sebelum: $LAMA)" || gagal "Kod sudah dihantar tetapi belum di-deploy. App masih menggunakan versi lama. Jalankan arahan ini sekali lagi."
BARU="$(senarai | versiDeploy "$DEPLOY")" || gagal "Deployment tidak dapat disahkan. Buka app dan semak versinya."
[ "$BARU" != "$LAMA" ] || gagal "Nombor deployment tidak berubah. Buka app dan semak versinya."
kata "" "✅ Versi $V sudah dihantar (deployment $BARU). Pautan app kekal sama." \
  "Buka semula app dan semak versinya di Lagi > Sistem & sandaran." \
  "Jika ada masalah, kembalikan versi lama dengan pilihan 'balik'."
