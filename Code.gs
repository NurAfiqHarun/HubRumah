/**
 * PENGURUSAN HUB RUMAH TANGGA - BACKEND GOOGLE SHEETS & KALENDAR (VERSI DIBAIKI)
 *
 * RAHSIA TIDAK LAGI DISIMPAN DALAM KOD. Tetapkan di:
 *   Project Settings (ikon gear) > Script Properties:
 *     SPREADSHEET_ID      - ID Google Sheet
 *     ISTERI_CALENDAR_ID  - e-mel Google Calendar isteri (pilihan)
 *     ISTERI_WEBCAL_URL   - pautan webcal iCloud BARU (pilihan)
 *
 *     ALLOW_EMBED         - '1' jika app dibenamkan dalam Google Sites / laman lain (pilihan)
 *
 * Langkah sekali sahaja selepas tampal kod:
 *   1. Tetapkan Script Properties di atas (atau isi setupProperties() dan jalankan sekali; nilai kosong diabaikan).
 *   2. Jalankan fixSheetFormats() sekali (membetulkan lajur tarikh dalam Sheet sedia ada).
 *   3. Services (+) > tambah "Drive API" (v3) jika mahu OCR gambar.
 *   4. Pastikan zon masa skrip, Spreadsheet dan Google Calendar = Asia/Kuala_Lumpur (app akan memberi amaran jika berbeza).
 *   5. Deploy > Manage deployments > Execute as: Me. Jangan kongsi URL web app di luar keluarga.
 */

// ==========================================
// 0. KONFIGURASI, KESELAMATAN & PEMBANTU
// ==========================================

// Versi fail ini. Mesti sama dengan VERSI_MODUL_ (Modul.gs) dan VERSI_UI (Index.html).
// "Semak sistem" dalam app akan memberi amaran jika ada fail yang tertinggal versi lama.
var VERSI_CODE_ = '2027-01-01b';

function prop_(k) {
  var v = (PropertiesService.getScriptProperties().getProperty(k) || '').trim();
  return /^ISI_/.test(v) ? '' : v;   // abaikan nilai contoh yang belum diganti
}

// Pilihan: isi nilai di bawah dan jalankan sekali. Nilai KOSONG diabaikan, jadi menjalankan semula fungsi ini
// (atau dipanggil tanpa sengaja) TIDAK akan memadam tetapan sedia ada dalam Script Properties.
function setupProperties() {
  if (!fromTriggerOrEditor_()) return { success: false, message: 'Hanya dari editor.' };
  var v = {
    SPREADSHEET_ID: '',
    ISTERI_CALENDAR_ID: '',
    ISTERI_WEBCAL_URL: ''
  };
  var p = {};
  Object.keys(v).forEach(function (k) { var s = String(v[k] || '').trim(); if (s) p[k] = s; });
  if (Object.keys(p).length) PropertiesService.getScriptProperties().setProperties(p, false);
  return { success: true, updated: Object.keys(p) };
}

// Semak zon masa skrip / Spreadsheet / Kalendar (tarikh boleh teranjak sehari jika berbeza)
// Bandingkan OFFSET sebenar (cth. +0800), bukan nama zon: Asia/Singapore = Asia/Kuala_Lumpur = sama.
function tzWarnings_() {
  var w = [], st = tz_(), now = new Date();
  function off(z) { try { return Utilities.formatDate(now, z, 'Z'); } catch (e) { return ''; } }
  var so = off(st);
  try {
    var ssz = getSS_().getSpreadsheetTimeZone();
    if (ssz && off(ssz) !== so) w.push('Zon masa Spreadsheet (' + ssz + ') berbeza daripada zon masa skrip (' + st + ').');
  } catch (e) {}
  try {
    var cz = CalendarApp.getDefaultCalendar().getTimeZone();
    if (cz && off(cz) !== so) w.push('Zon masa Google Calendar (' + cz + ') berbeza daripada zon masa skrip (' + st + ').');
  } catch (e2) {}
  return w;
}

function tz_() { return Session.getScriptTimeZone(); }
function fmt_(d, f) { return Utilities.formatDate(d, tz_(), f); }
function todayKey_() { return fmt_(new Date(), 'yyyy-MM-dd'); }

// Lalai: app TIDAK boleh dibenamkan dalam laman lain (elak clickjacking).
// Jika anda membenamkan app dalam Google Sites dsb., tetapkan Script Property ALLOW_EMBED = 1.
function doGet() {
  var out = HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Hub Rumah')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, viewport-fit=cover');
  // Skrin utama telefon: buka penuh skrin + ikon 🏡. APP_ICON_URL (pilihan) = pautan PNG ikon anda sendiri.
  try { out.addMetaTag('apple-mobile-web-app-capable', 'yes'); } catch (e1) {}
  try { out.addMetaTag('mobile-web-app-capable', 'yes'); } catch (e2) {}
  try { out.setFaviconUrl(prop_('APP_ICON_URL') || 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/72x72/1f3e1.png'); } catch (e3) {}
  out.setXFrameOptionsMode(prop_('ALLOW_EMBED') === '1' ? HtmlService.XFrameOptionsMode.ALLOWALL : HtmlService.XFrameOptionsMode.DEFAULT);
  return out;
}

// Satu-satunya titik masuk POST: teks notifikasi bank daripada telefon (lihat NOTIFIKASI BANK dalam Modul.gs).
// Tanpa kunci rahsia yang sah tiada apa-apa berlaku. Tiada data dipulangkan. Kunci itu hanya boleh
// menambah rekod yang jelas dan kecil (lihat ntAuto_), dan orang itu dimaklumkan setiap kali.
function doPost(e) {
  var ok = false;
  try {
    var q = (e && e.parameter) || {}, isi = String((e && e.postData && e.postData.contents) || ''), j = {};
    var who = ntSiapa_(q.k);
    if (who && isi.length <= 8000) {
      if (/^\s*\{/.test(isi)) { try { j = JSON.parse(isi) || {}; } catch (e1) { j = {}; } }
      // Medan "t" dijangka, tetapi terima juga teks di bawah nama medan lain (cth. Key dalam Shortcuts tertinggal kosong)
      var json = /^\s*\{/.test(isi), teks = json ? String(j.t || '') : String(q.t || isi);
      if (json && !/\d/.test(teks)) teks = Object.keys(j).map(function (k) { return typeof j[k] === 'string' ? j[k] : ''; }).join(' ');
      if (!j.uji) ntTerima_(who, String(q.b || ''), String(q.d || '').charAt(0) === 'i' ? 'i' : 'a', teks.substring(0, 2000));
      ok = true;
    }
  } catch (err) { console.error('doPost', tapisRahsia_(err && err.message || err)); }
  return ContentService.createTextOutput(JSON.stringify({ ok: ok })).setMimeType(ContentService.MimeType.JSON);
}

// Semua fungsi awam melalui api_ (tangkap ralat) dan write_ (kunci penulisan serentak).
// Semua fungsi awam melalui api_. Ia hanya berjalan jika permintaan disahkan oleh rpcCall (PIN sah).
// Panggilan terus dari pelayar (google.script.run.namaFungsi) tanpa sesi akan ditolak.
var AUTH_OK_ = false;      // ditetapkan oleh rpcCall selepas token sesi disahkan
var CURRENT_WHO_ = '';     // 'Suami' | 'Isteri' : identiti sebenar daripada PIN

function api_(fn) {
  if (!AUTH_OK_) return { success: false, auth: true, message: 'Sesi tamat. Sila masukkan PIN.' };
  try {
    return fn();
  } catch (e) {
    if (e && e.konflik) return { success: false, konflik: e.konflik, message: e.message };
    return { success: false, message: tapisRahsia_(e && e.message ? e.message : e) };
  }
}

// Mesej ralat Google boleh mengandungi alamat penuh permintaan, termasuk token bot. Buang sebelum dipapar atau disimpan.
function tapisRahsia_(s) {
  return String(s == null ? '' : s).replace(/bot\d+:[A-Za-z0-9_-]+/g, 'bot***').replace(/\d{6,}:[A-Za-z0-9_-]{25,}/g, '***');
}

// Kunci skrip yang sedar akan sarangan: jika larian ini sudah memegang kunci (cth. dalam write_),
// fungsi dalaman terus berjalan tanpa mengambil atau melepaskan kunci sekali lagi.
var LOCK_DEPTH_ = 0;
function withLock_(ms, fn, tryOnly) {
  if (LOCK_DEPTH_ > 0) return fn();
  var lock = LockService.getScriptLock();
  if (tryOnly) { if (!lock.tryLock(ms)) return undefined; } else lock.waitLock(ms);
  LOCK_DEPTH_++;
  ROWS_CACHE_ = {};   // penulisan akan berlaku: buang cache bacaan
  try { return fn(); }
  finally {
    LOCK_DEPTH_--; ROWS_CACHE_ = {};
    try { if (SS_CACHE_) SpreadsheetApp.flush(); } catch (e) { console.error('flush', e); }   // pastikan tulisan siap sebelum peranti lain membaca
    lock.releaseLock();
  }
}

function write_(fn) {
  return api_(function () {
    var top = LOCK_DEPTH_ === 0, r = withLock_(15000, fn);
    if (top) selepasTulis_();
    return r;
  });
}
function selepasTulis_() {
  if (typeof BJ_DIRTY_ !== 'undefined' && BJ_DIRTY_) { BJ_DIRTY_ = false; try { hadCheck_(); } catch (e) { console.error('hadCheck', e); } }
}

function str_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().substring(0, max || 200);
}

function cleanUrl_(u) {
  u = str_(u, 1000);
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) throw new Error('Pautan mesti bermula dengan http:// atau https://');
  return u;
}

function cleanImage_(u) {
  u = String(u == null ? '' : u).trim();
  if (!u) return '';
  if (/^https?:\/\//i.test(u)) return u.substring(0, 1000);
  if (/^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+\/=]+$/i.test(u)) {
    if (u.length > 45000) throw new Error('Gambar terlalu besar untuk disimpan dalam Sheet.');
    return u;
  }
  throw new Error('Format gambar tidak sah.');
}

function parseDateKey_(s) {
  var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new Error('Format tarikh tidak sah: ' + s);
  var y = +m[1], mo = +m[2] - 1, d = +m[3];
  var dt = new Date(y, mo, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) throw new Error('Tarikh tidak sah: ' + s);
  return dt;
}

function parseDateTime_(ds, ts) {
  var base = parseDateKey_(ds);
  var m = String(ts || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) throw new Error('Format masa tidak sah: ' + ts);
  var h = +m[1], mi = +m[2];
  if (h > 23 || mi > 59) throw new Error('Masa tidak sah: ' + ts);
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, mi);
}

// ==========================================
// 1. PEMBANTU SPREADSHEET
// ==========================================

// Spreadsheet & Sheet disimpan sementara sepanjang satu pelaksanaan (elak openById berulang = lebih laju)
var SS_CACHE_ = null;
var SHEET_CACHE_ = {};
var SS_TZ_ = '';   // zon masa Spreadsheet: ditanya sekali sahaja bagi setiap larian
function ssTz_() { return SS_TZ_ || (SS_TZ_ = getSS_().getSpreadsheetTimeZone()); }

function getSS_() {
  if (SS_CACHE_) return SS_CACHE_;
  var id = prop_('SPREADSHEET_ID');
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Spreadsheet tidak dijumpai. Semak SPREADSHEET_ID dalam Script Properties.');
  SS_CACHE_ = ss;
  return ss;
}

var SHEETS_ = {
  bahan:    { name: 'Inventori_Bahan',   headers: ['ID', 'Nama', 'Kuantiti', 'Tarikh_Beli', 'Tarikh_Terakhir_Guna'], numeric: [3], dateCols: [4, 5], prefix: 'bb_' },
  sayur:    { name: 'Inventori_Sayur',   headers: ['ID', 'Nama', 'Kuantiti', 'Tarikh_Beli', 'Tarikh_Terakhir_Guna'], numeric: [3], dateCols: [4, 5], prefix: 'bs_' },
  kering:   { name: 'Inventori_Kering',  headers: ['ID', 'Nama', 'Kuantiti', 'Tarikh_Beli', 'Tarikh_Terakhir_Guna'], numeric: [3], dateCols: [4, 5], prefix: 'bk_' },
  makanan:  { name: 'Inventori_Makanan', headers: ['ID', 'Nama', 'Kuantiti', 'Tarikh_Dimasak', 'Tarikh_Terakhir_Makan'], numeric: [3], dateCols: [4, 5], prefix: 'ma_' },
  anak:     { name: 'Inventori_Anak',    headers: ['ID', 'Nama', 'Kuantiti', 'Tarikh_Beli', 'Tarikh_Terakhir_Guna'], numeric: [3], dateCols: [4, 5], prefix: 'ia_' },
  // Harga & Deskripsi ditambah di HUJUNG (lajur 9 & 10) supaya data lama kekal di tempatnya
  wishlist: { name: 'Wishlist',          headers: ['ID', 'Item', 'Kategori', 'Jenis', 'Pautan', 'Gambar', 'Status', 'Tarikh_Selesai', 'Harga', 'Deskripsi'], numeric: [9], numFmt: { 9: '0.00' }, dateCols: [8], prefix: 'w_' },
  shopping: { name: 'Shopping',          headers: ['ID', 'Item', 'Kategori', 'Pemilik', 'Status', 'Tarikh_Dibeli'], numeric: [], dateCols: [], prefix: 'shop_' }
};

function newId_(prefix) { return prefix + Date.now() + '_' + Math.floor(Math.random() * 1000); }

function getSheet_(cfg) {
  if (SHEET_CACHE_[cfg.name]) return SHEET_CACHE_[cfg.name];
  var ss = getSS_();
  var sh = ss.getSheetByName(cfg.name);
  if (!sh) {
    // Dua permintaan serentak boleh cuba mencipta sheet yang sama: kunci, semak semula, baru cipta
    var make = function () {
      var s2 = ss.getSheetByName(cfg.name);
      if (!s2) {
        try { s2 = ss.insertSheet(cfg.name); }
        catch (eI) { SpreadsheetApp.flush(); s2 = ss.getSheetByName(cfg.name); if (!s2) throw eI; }
        if (s2.getLastRow() === 0) initSheet_(s2, cfg);
      }
      return s2;
    };
    var got = withLock_(15000, make, true);
    sh = got || make();
  }
  if (sh.getLastRow() === 0) initSheet_(sh, cfg);
  // Sheet sedia ada yang kekurangan lajur (cth. Tarikh_Selesai): tambah lajur + pengepala secara automatik
  if (sh.getLastColumn() < cfg.headers.length) {
    if (sh.getMaxColumns() < cfg.headers.length) sh.insertColumnsAfter(sh.getMaxColumns(), cfg.headers.length - sh.getMaxColumns());
    for (var c = sh.getLastColumn() + 1; c <= cfg.headers.length; c++) {
      sh.getRange(1, c).setValue(cfg.headers[c - 1]).setFontWeight('bold').setBackground('#f1f5f9');
      if (cfg.numeric.indexOf(c) === -1) sh.getRange(2, c, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat('@');
    }
  }
  SHEET_CACHE_[cfg.name] = sh;
  return sh;
}

function initSheet_(sh, cfg) {
  {
    sh.appendRow(cfg.headers);
    sh.getRange(1, 1, 1, cfg.headers.length).setFontWeight('bold').setBackground('#f1f5f9');
    // Format teks supaya tarikh/formula tidak ditukar oleh Sheets
    cfg.headers.forEach(function (h, i) {
      if (cfg.numeric.indexOf(i + 1) === -1) {
        sh.getRange(2, i + 1, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat('@');
      }
    });
  }
}

function normDate_(v, zone) {
  if (v instanceof Date) return Utilities.formatDate(v, zone, 'yyyy-MM-dd');
  var s = String(v == null ? '' : v).trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.substring(0, 10);
  var m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/); // dd/MM/yyyy
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return s;
}

// Cache bacaan untuk satu permintaan sahaja. Hanya digunakan di luar kunci; setiap penulisan berlaku
// di dalam withLock_ yang mengosongkan cache semasa masuk dan keluar, jadi data tidak pernah basi.
var ROWS_CACHE_ = {};
function readRows_(cfg) {
  var useCache = LOCK_DEPTH_ === 0, ck = cfg.name + '|' + cfg.headers.length;
  if (useCache && ROWS_CACHE_[ck]) return ROWS_CACHE_[ck].map(function (r) { return r.slice(); });
  // Laluan laju: baca seluruh sheet dengan satu panggilan (setiap panggilan ke Sheets mengambil masa).
  // Sheet yang belum wujud, kosong atau kekurangan lajur melalui getSheet_, yang mencipta dan membaikinya.
  var n = cfg.headers.length, sh = SHEET_CACHE_[cfg.name] || getSS_().getSheetByName(cfg.name);
  var v = sh ? sh.getDataRange().getValues() : null;
  if (v && v[0].length >= n) { SHEET_CACHE_[cfg.name] = sh; v.shift(); }
  else {
    sh = getSheet_(cfg);
    var last = sh.getLastRow();
    v = last < 2 ? [] : sh.getRange(2, 1, last - 1, n).getValues();
  }
  var rows = v.filter(function (r) { return String(r[0]).trim() !== ''; }).map(function (r) { return r.length > n ? r.slice(0, n) : r; });
  if (useCache) ROWS_CACHE_[ck] = rows.map(function (r) { return r.slice(); });
  return rows;
}

function findRow_(sh, id) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) return i + 2;
  }
  return 0;
}

function writeRow_(sh, row, values, cfg) {
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), row - sh.getMaxRows());
  var range = sh.getRange(row, 1, 1, values.length);
  range.setNumberFormats([cfg.headers.map(function (h, i) { return cfg.numeric.indexOf(i + 1) > -1 ? ((cfg.numFmt && cfg.numFmt[i + 1]) || '0') : '@'; })]);
  range.setValues([values]);
}

function appendRow_(cfg, values) {
  var sh = getSheet_(cfg);
  writeRow_(sh, sh.getLastRow() + 1, values, cfg);
}

function deleteById_(cfg, id) {
  var sh = getSheet_(cfg);
  var row = findRow_(sh, id);
  if (row) sh.deleteRow(row);
  return { success: true };
}

// Jalankan SEKALI untuk Sheet sedia ada: tukar lajur tarikh kepada teks YYYY-MM-DD tanpa merosakkan data.
function fixSheetFormats() {
  if (!fromTriggerOrEditor_()) return { success: false, message: 'Hanya dari editor.' };
  var zone = ssTz_();
  ['bahan', 'sayur', 'kering', 'makanan', 'anak', 'wishlist'].forEach(function (k) {
    var cfg = SHEETS_[k];
    var sh = getSheet_(cfg);
    var last = sh.getLastRow();
    if (last < 2) return;
    cfg.dateCols.forEach(function (c) {
      var range = sh.getRange(2, c, last - 1, 1);
      var vals = range.getValues().map(function (r) { return [normDate_(r[0], zone)]; });
      range.setNumberFormat('@');
      range.setValues(vals);
    });
  });
}

// ==========================================
// 2. INVENTORI
// ==========================================

function invFetch_(cfg) {
  var zone = ssTz_();
  return readRows_(cfg).map(function (r) {
    var q = Number(r[2]);
    return {
      id: String(r[0]),
      name: String(r[1]),
      quantity: isNaN(q) ? 0 : q,           // 0 kekal 0 (dahulu dipaparkan sebagai 1)
      date: normDate_(r[3], zone),
      lastUsed: normDate_(r[4], zone)
    };
  });
}

// Inventori lama (5 sheet) kini digantikan oleh DapurKu (Modul.gs). invFetch_ di atas kekal untuk pindahan sekali.

// ==========================================
// 3. WISHLIST
// ==========================================

// Kunci ringkas untuk mengenal pasti gambar base64 tanpa menghantar semula keseluruhannya
function imgKey_(img) { return img.length + ':' + img.substring(img.length - 24); }

// known: { id: imgKey } gambar yang sudah ada dalam cache peranti. Gambar base64 yang tidak berubah tidak dihantar semula.
function fetchWishlist(known) {
  return api_(function () {
    known = (known && typeof known === 'object') ? known : {};
    var zone = ssTz_();
    var data = readRows_(SHEETS_.wishlist).map(function (r) {
      var id = String(r[0]), img = String(r[5] || ''), o = {
        id: id, item: String(r[1]), category: String(r[2]), type: String(r[3]),
        link: String(r[4]), image: img, status: String(r[6]), doneDate: normDate_(r[7], zone),
        price: (r[8] === '' || r[8] == null || isNaN(Number(r[8]))) ? '' : Number(r[8]),
        desc: String(r[9] == null ? '' : r[9])
      };
      if (/^data:/i.test(img)) {
        o.imgKey = imgKey_(img);
        if (known[id] === o.imgKey) { o.image = ''; o.imgCached = true; }
      }
      return o;
    });
    return { success: true, data: data };
  });
}

// Penerangan: benarkan baris baharu, buang aksara kawalan lain
function cleanDesc_(v) {
  return String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().substring(0, 1000);
}
function cleanPrice_(v) {
  if (v === '' || v == null) return '';
  var n = Number(String(v).replace(/,/g, '').replace(/^RM\s*/i, ''));
  if (!isFinite(n) || n < 0) throw new Error('Harga tidak sah.');
  return Math.round(n * 100) / 100;
}

function addWishlist(item) {
  return write_(function () {
    item = item || {};
    var name = str_(item.item, 200);
    if (!name) throw new Error('Nama item diperlukan.');
    var cat = ['Anak', 'Suami', 'Isteri'].indexOf(item.category) > -1 ? item.category : 'Anak';
    var type = ['Barang', 'Tugasan'].indexOf(item.type) > -1 ? item.type : 'Barang';
    var id = newId_(SHEETS_.wishlist.prefix);
    appendRow_(SHEETS_.wishlist, [id, name, cat, type, cleanUrl_(item.link), cleanImage_(item.image), 'pending', '', '', cleanDesc_(item.desc)]);
    return { success: true, id: id };
  });
}

// Tanda siap: simpan tarikh dibeli/diselesaikan (+ harga bagi Barang). Nyahtanda: kosongkan tarikh & harga.
// logExpense = true: harga turut dicatat dalam modul Belanja.
function toggleWishlistStatus(id, status, doneDate, price, logExpense, who) {
  return write_(function () {
    var done = status === 'completed';
    var dateKey = done ? (doneDate ? normDate_(doneDate, tz_()) : todayKey_()) : '';
    if (done) parseDateKey_(dateKey);
    var sh = getSheet_(SHEETS_.wishlist);
    var row = findRow_(sh, id);
    if (!row) throw new Error('Item tidak dijumpai.');
    var cur = sh.getRange(row, 1, 1, 4).getValues()[0];
    var isBarang = String(cur[3]) !== 'Tugasan';
    var pr = (done && isBarang) ? cleanPrice_(price) : '';
    sh.getRange(row, 7).setNumberFormat('@').setValue(done ? 'completed' : 'pending');
    sh.getRange(row, 8).setNumberFormat('@').setValue(dateKey);
    sh.getRange(row, 9).setNumberFormat('0.00').setValue(pr);
    var logged = false;
    if (done && logExpense && pr !== '' && pr > 0 && typeof modInsert_ === 'function') {
      modInsert_('belanja', {
        date: dateKey, amount: pr, category: String(cur[2]) === 'Anak' ? 'Anak' : 'Lain-lain',
        note: 'Wishlist: ' + String(cur[1]), who: ['Suami', 'Isteri'].indexOf(who) > -1 ? who : ''
      });
      logged = true;
    }
    return { success: true, logged: logged };
  });
}

// Kemaskini butiran penuh. p.image: tidak dihantar = kekalkan, '' = buang, selain itu = gambar baharu.
function updateWishlist(id, p) {
  return write_(function () {
    p = p || {};
    var name = str_(p.item, 200);
    if (!name) throw new Error('Nama item diperlukan.');
    var cat = ['Anak', 'Suami', 'Isteri'].indexOf(p.category) > -1 ? p.category : 'Anak';
    var type = ['Barang', 'Tugasan'].indexOf(p.type) > -1 ? p.type : 'Barang';
    var link = cleanUrl_(p.link);
    var done = p.status === 'completed';
    var dateKey = done ? (p.doneDate ? normDate_(p.doneDate, tz_()) : todayKey_()) : '';
    if (done) parseDateKey_(dateKey);

    var sh = getSheet_(SHEETS_.wishlist);
    var row = findRow_(sh, id);
    if (!row) throw new Error('Item tidak dijumpai.');
    var cur = sh.getRange(row, 1, 1, SHEETS_.wishlist.headers.length).getValues()[0];
    var image = (p.image === undefined || p.image === null) ? String(cur[5] || '') : cleanImage_(p.image);
    var price = (done && type === 'Barang') ? cleanPrice_(p.price) : '';
    var desc = p.desc === undefined ? String(cur[9] || '') : cleanDesc_(p.desc);
    writeRow_(sh, row, [String(cur[0]), name, cat, type, link, image, done ? 'completed' : 'pending', dateKey, price, desc], SHEETS_.wishlist);
    return { success: true };
  });
}

function deleteWishlist(id) { return write_(function () { return buangRekod_(modCfg_('wishlist'), id); }); }

// Shopping lama kini digantikan oleh Senarai Beli DapurKu (Modul.gs). Sheet lama kekal sebagai arkib.

// ==========================================
// 5. KALENDAR
// ==========================================

function getIsteriCal_() {
  var id = String(prop_('ISTERI_CALENDAR_ID') || '').trim();
  if (!id) return null;
  var c = null;
  try { c = CalendarApp.getCalendarById(id); } catch (e) { c = null; }
  // Kalendar yang dikongsi tetapi belum ada dalam senarai kalendar akaun ini: langgan sekali (tersembunyi tidak perlu; ia patut kelihatan)
  if (!c) { try { c = CalendarApp.subscribeToCalendar(id); } catch (e2) { c = null; } }
  return c;
}

// Logik gabungan acara (digunakan oleh app dan peringatan harian)
function eventsBetween_(owner, start, end) {
  var out = [], seen = {}, warnings = [];

  processCalendarEvents_(CalendarApp.getDefaultCalendar().getEvents(start, end), 'primary', out, seen, owner);

  var isteri = getIsteriCal_();
  if (isteri) {
    try {
      processCalendarEvents_(isteri.getEvents(start, end), 'isteri_cal', out, seen, owner);
    } catch (err) {
      warnings.push('Kalendar Google isteri: ' + err.message);
    }
  } else if (prop_('ISTERI_CALENDAR_ID')) {
    warnings.push('Kalendar Google isteri tidak dapat diakses (pastikan ia dilanggan/dikongsi).');
  }

  var web = prop_('ISTERI_WEBCAL_URL');
  if (web) {
    try {
      fetchICloudEvents_(web, start, end, out, seen, owner);
    } catch (err2) {
      warnings.push('iCloud: ' + err2.message);
    }
  }
  return { events: out, warnings: warnings };
}

function fetchEvents(targetOwner, startStr, endStr) {
  return api_(function () {
    var owner = String(targetOwner || 'semua').toLowerCase();
    var now = new Date();
    var start = startStr ? parseDateKey_(startStr) : new Date(now.getFullYear(), now.getMonth() - 2, 1);
    var end = endStr ? parseDateKey_(endStr) : new Date(now.getFullYear(), now.getMonth() + 6, 1);
    if (end <= start) throw new Error('Julat tarikh tidak sah.');
    if (end - start > 1100 * 86400000) throw new Error('Julat tarikh terlalu besar.');
    var r = eventsBetween_(owner, start, end), cuti = [], sek = [];
    try { cuti = cutiUmum_(start, end); } catch (eC) { r.warnings.push('Cuti umum: ' + eC.message); }
    try {
      var sk = fmt_(start, 'yyyy-MM-dd'), ek = fmt_(end, 'yyyy-MM-dd');
      modRows_('sekolah').forEach(function (o) {
        if (o.type !== 'Cuti' || !o.date) return;
        var en = o.endDate || o.date;
        if (en >= sk && o.date <= ek) sek.push({ start: o.date, end: en, title: o.title, child: o.child });
      });
    } catch (eS) {}
    return { success: true, events: r.events, holidays: cuti, cutiNegeri: (cutiInfo_(cutiKod_()) || ['', ''])[1], schoolBreaks: sek, warnings: r.warnings.concat(tzWarnings_()) };
  });
}

function ownersFor_(e, calSource) {
  var desc = (e.getDescription() || '').toUpperCase();
  var title = (e.getTitle() || '').toUpperCase();
  var isI = false, isS = false;
  if (desc.indexOf('[ISTERI]') > -1 || desc.indexOf('[I]') > -1 || calSource === 'isteri_cal') isI = true;
  if (desc.indexOf('[SUAMI]') > -1 || desc.indexOf('[S]') > -1) isS = true;
  if (desc.indexOf('[SEMUA]') > -1 || desc.indexOf('[BOTH]') > -1 || title.indexOf('[SEMUA]') > -1) { isI = true; isS = true; }
  if (!isI && !isS) {
    if (calSource === 'isteri_cal') isI = true;
    else if (/ISTERI|MAMA|WIFE/.test(title)) isI = true;
    else isS = true;
  }
  var o = [];
  if (isS) o.push('Suami');
  if (isI) o.push('Isteri');
  return o;
}

function processCalendarEvents_(events, calSource, out, seen, targetOwner) {
  events.forEach(function (e) {
    var recurring = false;
    try { recurring = e.isRecurringEvent(); } catch (x) {}
    emitEvent_(out, seen, targetOwner, {
      id: e.getId(),
      title: e.getTitle() || '',
      location: e.getLocation() || '',
      start: e.getStartTime(),
      end: e.getEndTime(),
      isAllDay: e.isAllDayEvent(),
      cal: calSource,
      readonly: false,           // acara berulang kini boleh diubah (acara ini sahaja / semua dalam siri)
      recurring: recurring,
      remind: acaraIngat_(e.getDescription()),
      owners: ownersFor_(e, calSource)
    });
  });
}

// Satu acara -> satu entri bagi SETIAP hari yang dilalui (acara berbilang hari kini muncul pada semua harinya).
function emitEvent_(out, seen, targetOwner, m) {
  var s = m.start;
  var e = (m.end && m.end > s) ? m.end : s;
  var last = new Date(e.getTime());
  if (e > s && (m.isAllDay || fmt_(e, 'HH:mm') === '00:00')) last = new Date(e.getTime() - 1000); // tamat eksklusif
  var startKey = fmt_(s, 'yyyy-MM-dd');
  var endKey = fmt_(last, 'yyyy-MM-dd');
  var owners = m.owners.filter(function (o) { return targetOwner === 'semua' || targetOwner === o.toLowerCase(); });
  if (!owners.length) return;

  var cur = parseDateKey_(startKey);
  for (var n = 0; n < 62; n++) {
    var k = fmt_(cur, 'yyyy-MM-dd');
    if (k > endKey) break;
    owners.forEach(function (o) {
      var sk = m.id + '|' + s.getTime() + '|' + k + '|' + o;
      if (seen[sk]) return;
      seen[sk] = true;
      out.push({
        id: m.id,
        title: m.title,
        dateKey: k,
        formattedDate: fmt_(cur, 'dd/MM/yyyy'),
        startDateRaw: startKey,
        endDateRaw: endKey,
        startTime: m.isAllDay ? 'Sepanjang Hari' : fmt_(s, 'HH:mm'),
        endTime: (m.isAllDay || e <= s) ? '' : fmt_(e, 'HH:mm'),
        startTimeRaw: fmt_(s, 'HH:mm'),
        endTimeRaw: fmt_(e, 'HH:mm'),
        isAllDay: !!m.isAllDay,
        location: m.location || '',
        owner: o,
        owners: m.owners.join(','),   // semua pemilik asal (untuk pilihan "Simpan ke kalendar" semasa edit)
        cal: m.cal,
        readonly: !!m.readonly,
        recurring: !!m.recurring,
        remind: m.remind == null ? '' : m.remind,
        endTs: e.getTime(), startTs: s.getTime()
      });
    });
    cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 1);
  }
}

// ---------- iCloud WebCal (ICS) ----------

function getIcsText_(url) {
  var cache = CacheService.getScriptCache();
  // Kunci cache bergantung pada URL: tukar pautan webcal = data baharu serta-merta
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, url);
  var pre = 'ics_' + Utilities.base64EncodeWebSafe(digest).substring(0, 10) + '_';
  var n = cache.get(pre + 'n');
  if (n) {
    var keys = [];
    for (var i = 0; i < Number(n); i++) keys.push(pre + i);
    var got = cache.getAll(keys), parts = [], ok = true;
    for (var j = 0; j < keys.length; j++) {
      if (got[keys[j]] == null) { ok = false; break; }
      parts.push(got[keys[j]]);
    }
    if (ok) return parts.join('');
  }
  var res = UrlFetchApp.fetch(url.replace(/^webcal:\/\//i, 'https://'), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('HTTP ' + res.getResponseCode());
  var text = res.getContentText();
  try {
    // Had CacheService ialah 100KB (bait) setiap nilai; 20,000 aksara selamat walaupun ada emoji/aksara berbilang bait
    var chunks = {}, c = 0;
    for (var p = 0; p < text.length; p += 20000) { chunks[pre + c] = text.substring(p, p + 20000); c++; }
    if (c <= 45) { chunks[pre + 'n'] = String(c); cache.putAll(chunks, 300); }
  } catch (e) {}
  return text;
}

function icsUnescape_(s) {
  return String(s || '').replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
}

function parseIcsDate_(val, params) {
  if (!val) return null;
  var v = String(val).trim();
  var m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?(Z)?$/);
  if (!m) return null;
  var y = +m[1], mo = +m[2] - 1, d = +m[3];
  if (/VALUE=DATE(?!-)/i.test(params || '') || m[4] === undefined) return { date: new Date(y, mo, d), allDay: true };
  var hh = +m[4], mi = +m[5], ss = +(m[6] || 0);
  if (m[7]) return { date: new Date(Date.UTC(y, mo, d, hh, mi, ss)), allDay: false };   // UTC (akhiran Z)
  var tzm = (params || '').match(/TZID=([^;:]+)/i);
  var zone = tzm ? tzm[1].replace(/"/g, '') : tz_();
  try {
    return { date: Utilities.parseDate(Utilities.formatString('%04d-%02d-%02dT%02d:%02d:%02d', y, mo + 1, d, hh, mi, ss), zone, "yyyy-MM-dd'T'HH:mm:ss"), allDay: false };
  } catch (e) {
    return { date: new Date(y, mo, d, hh, mi, ss), allDay: false };
  }
}

function parseIcsDuration_(v) {
  var m = String(v || '').match(/^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m) return 0;
  return (((+m[1] || 0) * 7 + (+m[2] || 0)) * 86400 + (+m[3] || 0) * 3600 + (+m[4] || 0) * 60 + (+m[5] || 0)) * 1000;
}

function parseIcs_(text) {
  text = String(text).replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '');   // sambung semula baris (line folding)
  var events = [], cur = null;
  text.split('\n').forEach(function (line) {
    if (line === 'BEGIN:VEVENT') { cur = { ex: [] }; return; }
    if (line === 'END:VEVENT') { if (cur) events.push(cur); cur = null; return; }
    if (!cur) return;
    var m = line.match(/^([A-Za-z0-9-]+)((?:;[^:]*)?):(.*)$/);
    if (!m) return;
    var name = m[1].toUpperCase(), params = m[2], val = m[3];
    if (name === 'SUMMARY') cur.summary = icsUnescape_(val);
    else if (name === 'LOCATION') cur.location = icsUnescape_(val);
    else if (name === 'UID') cur.uid = val.trim();
    else if (name === 'STATUS') cur.status = val.trim().toUpperCase();
    else if (name === 'DTSTART') cur.start = parseIcsDate_(val, params);
    else if (name === 'DTEND') cur.end = parseIcsDate_(val, params);
    else if (name === 'DURATION') cur.duration = parseIcsDuration_(val);
    else if (name === 'RRULE') cur.rrule = val.trim();
    else if (name === 'RECURRENCE-ID') cur.recId = parseIcsDate_(val, params);
    else if (name === 'EXDATE') {
      val.split(',').forEach(function (x) { var p = parseIcsDate_(x, params); if (p) cur.ex.push(p.date); });
    }
  });
  return events;
}

function nthWeekday_(y, m, ord, wd) {
  var day;
  if (ord > 0) {
    var first = new Date(y, m, 1).getDay();
    day = 1 + ((wd - first + 7) % 7) + (ord - 1) * 7;
  } else {
    var lastD = new Date(y, m + 1, 0);
    day = lastD.getDate() - ((lastD.getDay() - wd + 7) % 7) + (ord + 1) * 7;
  }
  var dt = new Date(y, m, day);
  return (day >= 1 && dt.getMonth() === m) ? day : 0;
}

// Pengembang RRULE: DAILY, WEEKLY, MONTHLY, YEARLY dengan INTERVAL, COUNT, UNTIL, BYDAY (termasuk ordinal),
// BYMONTHDAY (termasuk negatif), BYMONTH, BYSETPOS dan WKST.
// winStart (pilihan): jika tiada COUNT, kiraan dilompat terus ke hampir julat tetingkap (acara lama yang panjang tidak terlepas).
function expandRRule_(start, ruleStr, winEnd, winStart) {
  var r = {};
  ruleStr.split(';').forEach(function (p) { var kv = p.split('='); if (kv[0]) r[kv[0].toUpperCase()] = kv[1] || ''; });
  var freq = r.FREQ;
  var interval = Math.max(1, parseInt(r.INTERVAL || '1', 10) || 1);
  var count = r.COUNT ? parseInt(r.COUNT, 10) : 0;
  var until = null;
  if (r.UNTIL) {
    var u = parseIcsDate_(r.UNTIL, '');
    if (u) until = u.allDay ? new Date(u.date.getTime() + 86400000 - 1) : u.date;
  }
  var dayMap = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
  var wkst = dayMap[String(r.WKST || 'MO').toUpperCase()];
  if (wkst === undefined) wkst = 1;
  function ints(s) { return String(s || '').split(',').map(function (x) { return parseInt(x, 10); }).filter(function (n) { return !isNaN(n) && n !== 0; }); }
  var byday = String(r.BYDAY || '').split(',').filter(Boolean).map(function (x) {
    var m = x.toUpperCase().match(/^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/);
    return m ? { ord: m[1] ? parseInt(m[1], 10) : 0, wd: dayMap[m[2]] } : null;
  }).filter(Boolean);
  var bymonthday = ints(r.BYMONTHDAY);
  var bymonth = ints(r.BYMONTH).filter(function (n) { return n >= 1 && n <= 12; });
  var bysetpos = ints(r.BYSETPOS);
  var h = start.getHours(), mi = start.getMinutes(), sc = start.getSeconds();
  var out = [], generated = 0, stop = false;

  function add(d) {
    if (d < start) return;
    if ((until && d > until) || d > winEnd) { stop = true; return; }
    generated++;
    out.push(d);
    if (count && generated >= count) stop = true;
  }
  function setPos(list) {
    if (!bysetpos.length || !list.length) return list;
    var res = [];
    bysetpos.forEach(function (p) { var idx = p > 0 ? p - 1 : list.length + p; if (idx >= 0 && idx < list.length) res.push(list[idx]); });
    res.sort(function (a, b) { return a - b; });
    return res.filter(function (v, i) { return i === 0 || v !== res[i - 1]; });
  }
  // Senarai hari (1..31) dalam bulan tertentu mengikut BYMONTHDAY / BYDAY
  function monthDays(y, m, defaultDay) {
    var lastD = new Date(y, m + 1, 0).getDate(), days = [];
    var md = bymonthday.map(function (n) { return n > 0 ? n : lastD + n + 1; }).filter(function (n) { return n >= 1 && n <= lastD; });
    if (byday.length) {
      byday.forEach(function (b) {
        if (b.ord) { var dd = nthWeekday_(y, m, b.ord, b.wd); if (dd) days.push(dd); }
        else for (var q = 1; q <= lastD; q++) if (new Date(y, m, q).getDay() === b.wd) days.push(q);
      });
      if (md.length) days = days.filter(function (d) { return md.indexOf(d) > -1; });
    } else if (md.length) {
      days = md;
    } else if (defaultDay <= lastD) {
      days = [defaultDay];
    }
    days.sort(function (a, b) { return a - b; });
    return days.filter(function (v, i) { return i === 0 || v !== days[i - 1]; });
  }
  function skip(unitMs) {
    if (count || !winStart || winStart <= start) return 0;
    return Math.max(0, Math.floor((winStart - start) / (unitMs * interval)) - 1);
  }

  var i, guard = 0, d;
  if (freq === 'DAILY') {
    i = skip(86400000);
    var wdF = byday.map(function (b) { return b.wd; });
    while (!stop && guard++ < 5000) {
      d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i * interval, h, mi, sc);
      if ((!wdF.length || wdF.indexOf(d.getDay()) > -1) && (!bymonth.length || bymonth.indexOf(d.getMonth() + 1) > -1) &&
          (!bymonthday.length || monthDays(d.getFullYear(), d.getMonth(), d.getDate()).indexOf(d.getDate()) > -1)) add(d);
      else if ((until && d > until) || d > winEnd) stop = true;
      i++;
    }
  } else if (freq === 'WEEKLY') {
    i = skip(7 * 86400000);
    var wds = byday.length ? byday.map(function (b) { return b.wd; }) : [start.getDay()];
    var offs = wds.map(function (w) { return (w - wkst + 7) % 7; }).sort(function (a, b) { return a - b; });
    var weekStart = start.getDate() - ((start.getDay() - wkst + 7) % 7);
    while (!stop && guard++ < 2000) {
      var wk = [];
      offs.forEach(function (o) {
        var x = new Date(start.getFullYear(), start.getMonth(), weekStart + i * 7 * interval + o, h, mi, sc);
        if (!bymonth.length || bymonth.indexOf(x.getMonth() + 1) > -1) wk.push(x);
      });
      wk = setPos(wk);
      if (!wk.length) {
        var probe = new Date(start.getFullYear(), start.getMonth(), weekStart + i * 7 * interval, h, mi, sc);
        if ((until && probe > until) || probe > winEnd) stop = true;
      }
      for (var k = 0; k < wk.length && !stop; k++) add(wk[k]);
      i++;
    }
  } else if (freq === 'MONTHLY') {
    i = skip(28 * 86400000) ? Math.max(0, Math.floor(((winStart.getFullYear() - start.getFullYear()) * 12 + winStart.getMonth() - start.getMonth()) / interval) - 1) : 0;
    while (!stop && guard++ < 1200) {
      var base = new Date(start.getFullYear(), start.getMonth() + i * interval, 1);
      if (bymonth.length && bymonth.indexOf(base.getMonth() + 1) === -1) {
        if ((until && base > until) || base > winEnd) stop = true;
        i++; continue;
      }
      var days = setPos(monthDays(base.getFullYear(), base.getMonth(), start.getDate()));
      if (!days.length && ((until && base > until) || base > winEnd)) stop = true;
      for (var z = 0; z < days.length && !stop; z++) add(new Date(base.getFullYear(), base.getMonth(), days[z], h, mi, sc));
      i++;
    }
  } else if (freq === 'YEARLY') {
    i = skip(365 * 86400000) ? Math.max(0, Math.floor((winStart.getFullYear() - start.getFullYear()) / interval) - 1) : 0;
    var months = bymonth.length ? bymonth.map(function (n) { return n - 1; }) : [start.getMonth()];
    months.sort(function (a, b) { return a - b; });
    while (!stop && guard++ < 300) {
      var y = start.getFullYear() + i * interval, list = [];
      months.forEach(function (m) {
        monthDays(y, m, start.getDate()).forEach(function (dd) { list.push(new Date(y, m, dd, h, mi, sc)); });
      });
      list = setPos(list);
      if (!list.length && new Date(y, 0, 1) > winEnd) stop = true;
      for (var q2 = 0; q2 < list.length && !stop; q2++) add(list[q2]);
      i++;
    }
  } else {
    out.push(start);
  }
  return out;
}

function fetchICloudEvents_(webcalUrl, start, end, out, seen, targetOwner) {
  if (targetOwner !== 'semua' && targetOwner !== 'isteri') return;
  var events = parseIcs_(getIcsText_(webcalUrl));

  // Pengecualian bagi acara berulang yang diubah (RECURRENCE-ID)
  var overridden = {};
  events.forEach(function (ev) {
    if (ev.recId && ev.uid) overridden[ev.uid + '|' + fmt_(ev.recId.date, 'yyyyMMdd')] = true;
  });

  events.forEach(function (ev, idx) {
    if (!ev.start || ev.status === 'CANCELLED') return;
    var allDay = ev.start.allDay;
    var dur;
    if (ev.end) dur = ev.end.date.getTime() - ev.start.date.getTime();
    else if (ev.duration) dur = ev.duration;
    else dur = allDay ? 86400000 : 0;
    if (dur < 0) dur = 0;
    var uid = ev.uid || ('ic_' + idx);

    var starts = [];
    if (ev.rrule && !ev.recId) {
      var exKeys = {};
      ev.ex.forEach(function (d) { exKeys[fmt_(d, 'yyyyMMdd')] = true; });
      expandRRule_(ev.start.date, ev.rrule, end, start).forEach(function (d) {
        var dk = fmt_(d, 'yyyyMMdd');
        if (!exKeys[dk] && !overridden[uid + '|' + dk]) starts.push(d);
      });
    } else {
      starts.push(ev.start.date);
    }

    starts.forEach(function (s) {
      var e = new Date(s.getTime() + dur);
      if (e < start && s < start) return;
      if (s >= end) return;
      emitEvent_(out, seen, targetOwner, {
        id: uid,
        title: ev.summary || 'Acara Isteri',
        location: ev.location || '',
        start: s,
        end: e,
        isAllDay: allDay,
        cal: 'icloud',
        readonly: true,
        recurring: !!ev.rrule,
        owners: ['Isteri']
      });
    });
  });
}

// ---------- Cipta / ubah / padam acara ----------

function readEventTimes_(p) {
  var sd = parseDateKey_(p.startDate);
  var ed = parseDateKey_(p.endDate || p.startDate);
  if (ed < sd) throw new Error('Tarikh tamat sebelum tarikh mula.');
  if (p.isAllDay) {
    return { allDay: true, start: sd, end: new Date(ed.getFullYear(), ed.getMonth(), ed.getDate() + 1) }; // tamat eksklusif
  }
  var st = parseDateTime_(p.startDate, p.startTime);
  var et = parseDateTime_(p.endDate || p.startDate, p.endTime);
  if (et <= st) throw new Error('Masa tamat mesti selepas masa mula.');
  return { allDay: false, start: st, end: et };
}

// [INGAT:n] dalam penerangan = minit sebelum acara (0 = tiada). Tiada tag: lalai 30 minit (acara bermasa).
function acaraIngat_(desc) { var m = /\[INGAT:(\d+)\]/i.exec(String(desc || '')); return m ? Number(m[1]) : null; }
function acaraIngatTag_(v) {
  if (v === '' || v == null) return '';
  var n = Math.round(Number(v));
  return isFinite(n) && n >= 0 && n <= 10080 ? ' [INGAT:' + n + ']' : '';
}
function acaraRecurrence_(p) {
  var r = String(p.repeat || '');
  if (['Mingguan', 'Bulanan', 'Tahunan', 'Harian'].indexOf(r) < 0) return null;
  var rec = CalendarApp.newRecurrence(), rule = r === 'Harian' ? rec.addDailyRule() : r === 'Mingguan' ? rec.addWeeklyRule() : r === 'Bulanan' ? rec.addMonthlyRule() : rec.addYearlyRule();
  var n = Math.round(Number(p.every) || 1); if (n >= 2 && n <= 52) rule.interval(n);
  if (p.repeatUntil) { var u = parseDateKey_(p.repeatUntil); rule.until(new Date(u.getFullYear(), u.getMonth(), u.getDate(), 23, 59)); }
  else rule.times(r === 'Harian' ? 365 : r === 'Mingguan' ? 104 : r === 'Bulanan' ? 60 : 20);
  return rec;
}

// ---------- CUTI UMUM IKUT NEGERI ----------
// Tahun dalam CUTI_JADUAL_ dibaca daripada jadual itu. Tahun lain daripada kalendar awam Google "Holidays in Malaysia".
// Negeri: pilihan dalam Kalendar (CUTI_NEGERI). Jika belum dipilih, negeri zon solat digunakan. Tanpa negeri, hanya cuti semua negeri.
var CUTI_CAL_ID_ = 'en.malaysia#holiday@group.v.calendar.google.com';
// [kod, nama, perkataan dalam kalendar Google]
var CUTI_NEGERI_ = [['JHR', 'Johor', ['johor']], ['KDH', 'Kedah', ['kedah']], ['KTN', 'Kelantan', ['kelantan']], ['MLK', 'Melaka', ['melaka', 'malacca']],
  ['NGS', 'Negeri Sembilan', ['negeri sembilan']], ['PHG', 'Pahang', ['pahang']], ['PRK', 'Perak', ['perak']], ['PLS', 'Perlis', ['perlis']],
  ['PNG', 'Pulau Pinang', ['penang', 'pulau pinang']], ['SBH', 'Sabah', ['sabah']], ['SWK', 'Sarawak', ['sarawak']], ['SGR', 'Selangor', ['selangor']],
  ['TRG', 'Terengganu', ['terengganu']], ['WLY01', 'Kuala Lumpur & Putrajaya', ['kuala lumpur', 'putrajaya']], ['WLY02', 'Labuan', ['labuan']]];
// [bulan-hari, nama, negeri ('*' = semua, '-KOD' = semua kecuali), tanda]. Tanda: g = cuti ganti, u = tarikh mungkin berubah.
// Tarikh 2027: Jadual Hari Kelepasan Am 2027, Jabatan Perdana Menteri (kabinet.gov.my/storage/2026/08/HKA_2027.pdf).
// Cuti ganti tiada dalam jadual itu: dikira daripada cuti yang jatuh pada Ahad, bagi negeri yang berehat hari Ahad.
var CUTI_JADUAL_ = { 2027: [
  ['01-01', 'Tahun Baharu', '-JHR -KDH -KTN -PLS -TRG'],
  ['01-06', 'Israk dan Mikraj', 'KDH NGS PLS TRG'],
  ['01-14', 'Hari Keputeraan Yang di-Pertuan Besar Negeri Sembilan', 'NGS'],
  ['01-22', 'Hari Thaipusam', 'JHR NGS PRK PNG SGR WLY01'],
  ['02-01', 'Hari Wilayah Persekutuan', 'WLY01 WLY02'],
  ['02-06', 'Tahun Baharu Cina', '*'],
  ['02-07', 'Tahun Baharu Cina (hari kedua)', '*'],
  ['02-08', 'Awal Ramadan', 'JHR KDH', 'u'],
  ['02-08', 'Cuti ganti Tahun Baharu Cina', '-JHR -KDH -KTN -TRG', 'g'],
  ['02-09', 'Cuti ganti Tahun Baharu Cina', 'JHR', 'g'],
  ['02-20', 'Hari Pengisytiharan Tarikh Kemerdekaan', 'MLK'],
  ['02-24', 'Hari Nuzul Al-Quran', 'KTN PHG PRK PLS PNG SGR TRG WLY01 WLY02'],
  ['03-04', 'Hari Ulang Tahun Pertabalan Sultan Terengganu', 'TRG'],
  ['03-10', 'Hari Raya Aidilfitri', '*', 'u'],
  ['03-11', 'Hari Raya Aidilfitri (hari kedua)', '*', 'u'],
  ['03-12', 'Hari Raya Aidilfitri (hari ketiga)', 'MLK', 'u'],
  ['03-23', 'Hari Keputeraan Sultan Johor', 'JHR'],
  ['03-26', 'Good Friday', 'SBH SWK'],
  ['03-30', 'Hari Jadi Yang di-Pertua Negeri Sabah', 'SBH'],
  ['04-26', 'Hari Keputeraan Sultan Terengganu', 'TRG'],
  ['05-01', 'Hari Pekerja', '*'],
  ['05-16', 'Hari Arafah', 'KTN TRG', 'u'],
  ['05-17', 'Hari Raya Aidiladha', '*', 'u'],
  ['05-17', 'Hari Keputeraan Raja Perlis', 'PLS'],
  ['05-18', 'Hari Raya Aidiladha (hari kedua)', 'KDH KTN PLS TRG', 'u'],
  ['05-20', 'Hari Wesak', '*'],
  ['05-22', 'Hari Hol Sultan Ahmad Shah', 'PHG'],
  ['05-30', 'Pesta Kaamatan', 'SBH WLY02'],
  ['05-31', 'Pesta Kaamatan (hari kedua)', 'SBH WLY02'],
  ['06-01', 'Hari Gawai Dayak', 'SWK'],
  ['06-01', 'Cuti ganti Pesta Kaamatan', 'SBH WLY02', 'g'],
  ['06-02', 'Hari Gawai Dayak (hari kedua)', 'SWK'],
  ['06-06', 'Awal Muharam', '*'],
  ['06-07', 'Hari Keputeraan Yang di-Pertuan Agong', '*'],
  ['06-08', 'Cuti ganti Awal Muharam', '-KDH -KTN -TRG', 'g'],
  ['06-20', 'Hari Keputeraan Sultan Kedah', 'KDH'],
  ['07-07', 'Hari Tapak Warisan Dunia George Town', 'PNG'],
  ['07-10', 'Hari Jadi Yang di-Pertua Negeri Pulau Pinang', 'PNG'],
  ['07-11', 'Hari Hol Almarhum Sultan Iskandar', 'JHR'],
  ['07-12', 'Cuti ganti Hari Hol Almarhum Sultan Iskandar', 'JHR', 'g'],
  ['07-22', 'Hari Kemerdekaan Sarawak', 'SWK'],
  ['07-30', 'Hari Keputeraan Sultan Pahang', 'PHG'],
  ['08-15', 'Maulidur Rasul', '*'],
  ['08-16', 'Cuti ganti Maulidur Rasul', '-KDH -KTN -TRG', 'g'],
  ['08-24', 'Hari Jadi Yang di-Pertua Negeri Melaka', 'MLK'],
  ['08-31', 'Hari Kebangsaan', '*'],
  ['09-16', 'Hari Malaysia', '*'],
  ['09-29', 'Hari Keputeraan Sultan Kelantan', 'KTN'],
  ['09-30', 'Hari Keputeraan Sultan Kelantan (hari kedua)', 'KTN'],
  ['10-09', 'Hari Jadi Yang di-Pertua Negeri Sarawak', 'SWK'],
  ['10-28', 'Hari Deepavali', '-SWK', 'u'],
  ['11-05', 'Hari Keputeraan Sultan Perak', 'PRK'],
  ['12-11', 'Hari Keputeraan Sultan Selangor', 'SGR'],
  ['12-24', 'Christmas Eve', 'SBH'],
  ['12-25', 'Hari Krismas', '*'],
  ['12-26', 'Israk dan Mikraj', 'KDH NGS PLS TRG'],
  ['12-27', 'Cuti ganti Israk dan Mikraj', 'NGS PLS', 'g']
] };
function cutiCal_() {
  var c = null;
  try { c = CalendarApp.getCalendarById(CUTI_CAL_ID_); } catch (e) {}
  if (!c) { try { c = CalendarApp.subscribeToCalendar(CUTI_CAL_ID_, { hidden: true, selected: false }); } catch (e2) { throw new Error('Kalendar cuti umum Google tidak dapat dilanggan.'); } }
  return c;
}
function cutiInfo_(kod) { return CUTI_NEGERI_.filter(function (n) { return n[0] === kod; })[0] || null; }
function cutiKod_() {
  var k = prop_('CUTI_NEGERI'); if (cutiInfo_(k)) return k;
  var z = prop_('SOLAT_ZONE') || ''; k = z.substring(0, 3) === 'WLY' ? z : z.substring(0, 3);
  return cutiInfo_(k) ? k : '';
}
function cutiKena_(negeri, kod) {
  if (negeri === '*') return true;
  if (!kod) return false;
  var a = negeri.split(' ');
  return negeri.charAt(0) === '-' ? a.indexOf('-' + kod) < 0 : a.indexOf(kod) > -1;
}
// Cuti bagi satu negeri dalam [start, end). type: semua (kelepasan persekutuan, termasuk Deepavali) | negeri | ganti
function cutiUmum_(start, end, kodPilih) {
  var kod = kodPilih === undefined ? cutiKod_() : kodPilih, info = cutiInfo_(kod);
  var ck = 'CUTI2|' + VERSI_CODE_ + '|' + start.getTime() + '|' + end.getTime() + '|' + kod, cache = CacheService.getScriptCache(), hit = cache.get(ck);
  if (hit) return JSON.parse(hit);
  var out = [], seen = {}, ralat = null;
  for (var y = start.getFullYear(); y <= end.getFullYear(); y++) {
    var a = new Date(Math.max(start.getTime(), new Date(y, 0, 1).getTime())), b = new Date(Math.min(end.getTime(), new Date(y + 1, 0, 1).getTime()));
    if (a >= b) continue;
    if (CUTI_JADUAL_[y]) {
      CUTI_JADUAL_[y].forEach(function (r) {
        var k = y + '-' + r[0], t = parseDateKey_(k), f = r[3] || '';
        if (k < fmt_(a, 'yyyy-MM-dd') || t >= b || !cutiKena_(r[2], kod)) return;
        out.push({ date: k, name: r[1], type: f === 'g' ? 'ganti' : /^(\*|-SWK)$/.test(r[2]) ? 'semua' : 'negeri', ubah: f === 'u' });
      });
      continue;
    }
    var acara = []; try { acara = cutiCal_().getEvents(a, b); } catch (eG) { ralat = eG; }
    acara.forEach(function (e) {
      var t = e.getTitle() || '', d = String(e.getDescription() || '').toLowerCase();
      if (/observance/.test(d)) return;
      var k = fmt_(e.getStartTime(), 'yyyy-MM-dd'), name = t.replace(/\s*\([^)]*\)\s*$/, '');
      if (CUTI_JADUAL_[k.substring(0, 4)]) return;
      var reg = (d.match(/holiday in ([^\n.]+)/) || [])[1] || (t.match(/\(([^)]+)\)\s*$/) || [])[1] || '';
      if (reg && !(info && info[2].some(function (w) { return reg.toLowerCase().indexOf(w) > -1; }))) return;
      if (seen[k + name]) return; seen[k + name] = 1;
      out.push({ date: k, name: name, type: reg ? 'negeri' : 'semua', ubah: false });
    });
  }
  if (ralat && !out.length) throw ralat;
  out.sort(function (p, q) { return p.date < q.date ? -1 : p.date > q.date ? 1 : 0; });
  if (ralat) { console.error('cuti Google', ralat); return out; }   // jadual tetap dipapar; cuba Google semula pada bacaan berikutnya
  try { cache.put(ck, JSON.stringify(out), 21600); } catch (e3) {}
  return out;
}
function cutiSenarai(kod, tahun) {
  return api_(function () {
    kod = String(kod || '') || cutiKod_(); tahun = Math.round(Number(tahun));
    if (kod && !cutiInfo_(kod)) throw new Error('Negeri tidak sah.');
    if (!(tahun >= 2020 && tahun <= 2100)) throw new Error('Tahun tidak sah.');
    return { success: true, kod: kod, guna: cutiKod_(), tahun: tahun, rasmi: !!CUTI_JADUAL_[tahun],
             negeri: CUTI_NEGERI_.map(function (n) { return { kod: n[0], nama: n[1] }; }),
             rows: kod ? cutiUmum_(new Date(tahun, 0, 1), new Date(tahun + 1, 0, 1), kod) : [] };
  });
}
function setCutiNegeri(kod) {
  return write_(function () {
    if (!cutiInfo_(String(kod || ''))) throw new Error('Negeri tidak sah.');
    PropertiesService.getScriptProperties().setProperty('CUTI_NEGERI', String(kod));
    return { success: true };
  });
}

function addSharedEvent(p) {
  return api_(function () {
    p = p || {};
    var title = str_(p.title, 200);
    if (!title) throw new Error('Tajuk acara diperlukan.');
    var t = readEventTimes_(p);
    var target = String(p.targetCal || 'semua').toLowerCase();
    var tag = target === 'isteri' ? '[ISTERI]' : (target === 'semua' ? '[SEMUA]' : '[SUAMI]');
    var opts = { description: tag + acaraIngatTag_(p.remind), location: str_(p.location, 300) };
    var rec = acaraRecurrence_(p);

    function create(cal) {
      if (rec) {
        if (t.allDay) return cal.createAllDayEventSeries(title, t.start, rec, opts);
        return cal.createEventSeries(title, t.start, t.end, rec, opts);
      }
      if (t.allDay) return cal.createAllDayEvent(title, t.start, t.end, opts);
      return cal.createEvent(title, t.start, t.end, opts);
    }

    var note = '';
    if (target === 'isteri') {
      var ic = getIsteriCal_();
      try {
        if (!ic) throw new Error('tiada akses');
        var mi = create(ic);
        tgFeed_('event', title + ' (' + fmt_(t.start, t.allDay ? 'dd/MM' : 'dd/MM HH:mm') + ')');
        return { success: true, id: mi && mi.getId ? mi.getId() : '', cal: 'isteri_cal' };
      } catch (err) {
        note = 'Kalendar isteri tidak boleh ditulis; acara disimpan dalam kalendar anda dengan tag [ISTERI].';
      }
    }
    var made = create(CalendarApp.getDefaultCalendar());
    tgFeed_('event', title + ' (' + fmt_(t.start, t.allDay ? 'dd/MM' : 'dd/MM HH:mm') + ')');
    return { success: true, note: note, id: made && made.getId ? made.getId() : '', cal: 'primary' };
  });
}

function findEvent_(id, calKey, origDate) {
  var cals = [];
  if (calKey === 'isteri_cal') { var ic = getIsteriCal_(); if (ic) cals.push(ic); }
  else if (calKey === 'primary') cals.push(CalendarApp.getDefaultCalendar());
  else {
    cals.push(CalendarApp.getDefaultCalendar());
    var ic2 = getIsteriCal_();
    if (ic2) cals.push(ic2);
  }
  for (var i = 0; i < cals.length; i++) {
    if (origDate) {
      var d = parseDateKey_(origDate);
      var evs = cals[i].getEvents(d, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1));
      for (var j = 0; j < evs.length; j++) {
        if (evs[j].getId() === id && fmt_(evs[j].getStartTime(), 'yyyy-MM-dd') === origDate) return evs[j];
      }
    }
    try {
      var ev = cals[i].getEventById(id);
      if (ev) return ev;
    } catch (e) {}
  }
  return null;
}

function updateSharedEvent(p) {
  return api_(function () {
    p = p || {};
    if (p.cal === 'icloud') throw new Error('Acara iCloud adalah baca sahaja.');
    var title = str_(p.title, 200);
    if (!title) throw new Error('Tajuk acara diperlukan.');
    var t = readEventTimes_(p);
    var ev = findEvent_(p.id, p.cal, p.origDate);
    if (!ev) throw new Error('Acara tidak dijumpai (mungkin sudah dipadam).');
    var semua = ev.isRecurringEvent() && p.scope === 'semua', tgt = semua ? ev.getEventSeries() : ev, note = '';
    tgt.setTitle(title);
    tgt.setLocation(str_(p.location, 300));
    if (!semua) { if (t.allDay) ev.setAllDayDates(t.start, t.end); else ev.setTime(t.start, t.end); }
    else note = 'Tajuk, lokasi, pemilik dan peringatan dikemas kini untuk semua acara dalam siri. Masa diubah melalui "acara ini sahaja" atau Google Calendar.';
    // Tag pemilik (kalendar utama) dan peringatan dalam penerangan
    var desc = String(tgt.getDescription() || '');
    if (p.cal === 'primary' && p.targetCal) {
      var target = String(p.targetCal).toLowerCase();
      var tag = target === 'isteri' ? '[ISTERI]' : (target === 'semua' ? '[SEMUA]' : '[SUAMI]');
      desc = tag + '\n' + desc.replace(/\[(ISTERI|SUAMI|SEMUA|BOTH|I|S)\]\s*/gi, '').trim();
    }
    if (p.remind !== undefined) desc = desc.replace(/\s*\[INGAT:\d+\]/gi, '') + acaraIngatTag_(p.remind);
    tgt.setDescription(desc.trim());
    // Pemilik ditukar kepada Isteri: pindahkan acara ke Google Calendar isteri (jika boleh ditulis) supaya muncul dalam kalendarnya
    if (p.cal === 'primary' && String(p.targetCal).toLowerCase() === 'isteri' && !ev.isRecurringEvent()) {
      var ic = getIsteriCal_();
      if (ic) {
        try {
          var o2 = { description: desc.trim(), location: str_(p.location, 300) };
          var nv = t.allDay ? ic.createAllDayEvent(title, t.start, t.end, o2) : ic.createEvent(title, t.start, t.end, o2);
          ev.deleteEvent();
          return { success: true, note: note, moved: true, id: nv.getId() };
        } catch (eM) { note = 'Kalendar Google isteri tidak boleh ditulis; acara kekal dalam kalendar anda dengan tag [ISTERI].'; }
      } else note = 'Kalendar Google isteri belum disambung; acara kekal dalam kalendar anda dengan tag [ISTERI].';
    }
    return { success: true, note: note };
  });
}

// Semak sambungan kalendar isteri: ditetapkan? boleh dibaca? boleh ditulis? (ujian: cipta & padam acara sementara pada 2099)
function semakKalendar() {
  return api_(function () {
    var out = { primary: CalendarApp.getDefaultCalendar().getName(), akaun: CalendarApp.getDefaultCalendar().getId(), istId: !!prop_('ISTERI_CALENDAR_ID'),
                istIdVal: String(prop_('ISTERI_CALENDAR_ID') || '').trim(), read: false, write: false, name: '', icloud: !!prop_('ISTERI_WEBCAL_URL'), err: '' };
    var ic = getIsteriCal_();
    if (ic) {
      out.name = ic.getName();
      try { ic.getEvents(new Date(), new Date(Date.now() + 86400000)); out.read = true; } catch (e) { out.err = e.message; }
      try { var tmp = ic.createEvent('Hub: ujian sambungan (dipadam automatik)', new Date(2099, 0, 1, 9), new Date(2099, 0, 1, 9, 5)); tmp.deleteEvent(); out.write = true; }
      catch (e2) { out.err = out.err || e2.message; }
    }
    return { success: true, status: out };
  });
}

function deleteSharedEvent(p) {
  return api_(function () {
    p = p || {};
    if (p.cal === 'icloud') throw new Error('Acara iCloud adalah baca sahaja.');
    var ev = findEvent_(p.id, p.cal, p.origDate);
    if (!ev) throw new Error('Acara tidak dijumpai (mungkin sudah dipadam).');
    if (ev.isRecurringEvent() && p.scope === 'semua') ev.getEventSeries().deleteEventSeries();
    else ev.deleteEvent();   // acara berulang: kejadian ini sahaja
    return { success: true };
  });
}

// ==========================================
// 6. OCR / AUTO-ISI ACARA
// ==========================================

function parseEventWithOCR(text, base64Image, mimeType) {
  return api_(function () {
    var t = String(text || '');
    if (base64Image) {
      if (String(base64Image).length > 7000000) throw new Error('Gambar terlalu besar (maks ~5MB).');
      t = (t + '\n' + ocrImage_(base64Image, mimeType)).trim();
    }
    if (!t.trim()) throw new Error('Tiada teks untuk diproses.');
    return { success: true, data: parseEventText_(t), rawText: t.substring(0, 500) };
  });
}

// Perlu Drive API (Services > + > Drive API v3). OCR dibuat dengan menukar gambar kepada Google Doc.
function ocrImage_(b64, mime) {
  if (typeof Drive === 'undefined') {
    throw new Error('OCR gambar memerlukan perkhidmatan "Drive API" (Services > + > Drive API, v3). Atau tampal teks sahaja.');
  }
  var blob = Utilities.newBlob(Utilities.base64Decode(b64), mime || 'image/jpeg', 'ocr_tmp');
  var file = Drive.Files.create({ name: 'ocr_tmp_' + Date.now(), mimeType: 'application/vnd.google-apps.document' }, blob, { ocrLanguage: 'ms' });
  try {
    return DocumentApp.openById(file.id).getBody().getText();
  } finally {
    try { DriveApp.getFileById(file.id).setTrashed(true); } catch (e) {}
  }
}

var MONTH_MAP_ = { jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mac: 3, mar: 3, march: 3, apr: 4, april: 4,
  mei: 5, may: 5, jun: 6, june: 6, jul: 7, julai: 7, july: 7, ogo: 8, ogos: 8, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, dis: 12, disember: 12, dec: 12, december: 12 };
var MONTH_RE_ = '(januari|january|februari|february|september|oktober|october|november|disember|december|august|ogos|julai|july|june|march|april|sept|mac|mei|may|jun|jul|ogo|aug|sep|okt|oct|nov|dis|dec|jan|feb|mar|apr)';

function pad2_(n) { return ('0' + n).slice(-2); }

function extractDates_(text) {
  var now = new Date();
  var found = [];
  var rest = text;

  function resolve(d, mo, y) {
    var yearGiven = !!y;
    y = y ? (y < 100 ? 2000 + y : y) : now.getFullYear();
    var dt = new Date(y, mo - 1, d);
    if (dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    if (!yearGiven && dt.getTime() < now.getTime() - 60 * 86400000) dt = new Date(y + 1, mo - 1, d);
    return dt;
  }
  function take(re, handler) {
    var m, g = new RegExp(re.source, re.flags.indexOf('g') > -1 ? re.flags : re.flags + 'g');
    while ((m = g.exec(rest)) !== null) {
      handler(m);
      rest = rest.substring(0, m.index) + new Array(m[0].length + 1).join(' ') + rest.substring(m.index + m[0].length);
      g.lastIndex = m.index + 1;
    }
  }

  take(/(\d{4})-(\d{2})-(\d{2})/, function (m) {
    var dt = resolve(+m[3], +m[2], +m[1]); if (dt) found.push({ i: m.index, d: dt });
  });
  take(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4}|\d{2})\b/, function (m) {
    var dt = resolve(+m[1], +m[2], +m[3]); if (dt) found.push({ i: m.index, d: dt });
  });
  take(new RegExp('(\\d{1,2})\\s*(?:-|\u2013|hingga|sehingga|to)\\s*(\\d{1,2})\\s+' + MONTH_RE_ + '\\b\\.?,?\\s*(\\d{4})?', 'i'), function (m) {
    var mo = MONTH_MAP_[m[3].toLowerCase()];
    var a = resolve(+m[1], mo, m[4] ? +m[4] : 0), b = resolve(+m[2], mo, m[4] ? +m[4] : 0);
    if (a) found.push({ i: m.index, d: a });
    if (b) found.push({ i: m.index + 1, d: b });
  });
  take(new RegExp('(\\d{1,2})\\s+' + MONTH_RE_ + '\\b\\.?,?\\s*(\\d{4})?', 'i'), function (m) {
    var dt = resolve(+m[1], MONTH_MAP_[m[2].toLowerCase()], m[3] ? +m[3] : 0); if (dt) found.push({ i: m.index, d: dt });
  });

  found.sort(function (a, b) { return a.i - b.i; });
  return { dates: found.map(function (f) { return f.d; }), rest: rest };
}

function extractTimes_(text) {
  var times = [];
  // Akhiran mesti perkataan penuh: "3 Ampang" BUKAN 03:00. Sokong "tengah hari" & "tengahari".
  // Format "8.30" tanpa akhiran diterima jika didahului "jam/pukul/pkl/masa".
  var re = /(\b(?:jam|pukul|pkl|masa)\s*)?(?:^|[^\d])(\d{1,2})(?:([:.])(\d{2}))?\s*(a\.m\.|p\.m\.|am|pm|pagi|petang|malam|tengah\s?hari|tengahari)?(?![\d\w])/gi;
  var m;
  while ((m = re.exec(text)) !== null) {
    var lead = !!m[1], sep = m[3], suf = (m[5] || '').toLowerCase().replace(/\./g, '').replace(/\s/g, '');
    if (sep !== ':' && !suf && !(lead && sep === '.')) continue;
    var h = +m[2], mi = m[4] ? +m[4] : 0;
    if (h > 23 || mi > 59) continue;
    if (suf && h > 12) continue;   // cth. "15 pagi" tidak masuk akal
    if (suf === 'pm' || suf === 'petang') { if (h < 12) h += 12; }
    else if (suf === 'malam') { if (h === 12) h = 0; else if (h >= 6) h += 12; }   // 12 malam = 00:00; 1-5 malam = awal pagi
    else if (suf === 'am' || suf === 'pagi') { if (h === 12) h = 0; }
    else if (suf === 'tengahhari' || suf === 'tengahari') { if (h >= 1 && h < 7) h += 12; }
    times.push(pad2_(h) + ':' + pad2_(mi));
  }
  return times;
}

function parseEventText_(text) {
  var lines = String(text).split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
  var res = { title: '', startDate: '', endDate: '', startTime: '', endTime: '', location: '' };

  for (var i = 0; i < lines.length; i++) {
    var lm = lines[i].match(/^(?:lokasi|tempat|venue|location|alamat)\s*[:\-]\s*(.+)$/i);
    if (lm) { res.location = lm[1].substring(0, 200); break; }
  }
  for (var j = 0; j < lines.length; j++) {
    if (/^(?:lokasi|tempat|venue|location|alamat|tarikh|date|masa|time|hari|waktu)\s*[:\-]/i.test(lines[j])) continue;
    if ((lines[j].match(/[A-Za-z]/g) || []).length < 3) continue;
    res.title = lines[j].replace(/^(?:tajuk|program|acara|event|title)\s*[:\-]\s*/i, '').substring(0, 100);
    break;
  }

  var ex = extractDates_(text);
  if (ex.dates.length) {
    var s = ex.dates[0], e = ex.dates.length > 1 && ex.dates[1] >= s ? ex.dates[1] : s;
    res.startDate = s.getFullYear() + '-' + pad2_(s.getMonth() + 1) + '-' + pad2_(s.getDate());
    res.endDate = e.getFullYear() + '-' + pad2_(e.getMonth() + 1) + '-' + pad2_(e.getDate());
  }
  var times = extractTimes_(ex.rest);
  if (times.length) {
    res.startTime = times[0];
    if (times.length > 1) res.endTime = times[1];
    else {
      var p = times[0].split(':');
      res.endTime = pad2_((+p[0] + 1) % 24) + ':' + p[1];
    }
  }
  return res;
}

// ==========================================
// PIN 6 DIGIT & SESI (disemak di pelayan)
// ==========================================
// PIN lalai 123456 dipasang SEKALI semasa naik taraf kepada 6 digit. Ia hanya boleh digunakan untuk mencipta
// PIN sendiri (tiada data boleh dibuka dengannya) dan tamat selepas PIN_LALAI_JAM_ jam.
// Tetapan semula PIN dari editor:
//   Project Settings > Script Properties > tambah PIN_SUAMI (atau PIN_ISTERI) = 6 digit.
//   Kali berikutnya app dibuka, PIN itu ditukar kepada bentuk hash dan nilai asal dipadam.
//   Semua peranti orang tersebut akan diminta PIN baharu.
// Sesi diingat 30 hari bagi setiap peranti. Kiraan PIN salah berasingan bagi setiap orang dan TIDAK luput:
//   5 salah berturut-turut = kunci 15 minit; 15 salah sehari = kunci 24 jam. Setiap kunci dimaklumkan melalui e-mel.
// Terkunci? Jalankan bukaKunciPin() dari editor.

var PIN_WHO_ = ['Suami', 'Isteri'];
var SESSION_DAYS_ = 30;
var PIN_RE_ = /^\d{6}$/, PIN_LALAI_ = '123456', PIN_LALAI_JAM_ = 48;
var PIN_MAX_FAIL_ = 5, PIN_LOCK_MIN_ = 15, PIN_MAX_DAY_ = 15;

function props_() { return PropertiesService.getScriptProperties(); }

function sha_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function pinSalt_() {
  var p = props_(), s = p.getProperty('PIN_SALT');
  if (!s) { s = Utilities.getUuid(); p.setProperty('PIN_SALT', s); }
  return s;
}
function pinHash_(who, pin) { return sha_(pinSalt_() + ':' + who + ':' + pin); }

function pinKey_(kind, who) { return 'PIN_' + kind + '_' + who.toUpperCase(); }   // HASH | VER | TEMP | FAIL

// Simpan PIN baharu: semua sesi orang itu ditamatkan dan kunci cubaan dibuang. PIN lalai = sementara.
function pinSet_(who, pin) {
  var p = props_();
  p.setProperty(pinKey_('HASH', who), pinHash_(who, pin));
  p.setProperty(pinKey_('VER', who), Utilities.getUuid());
  p.deleteProperty(pinKey_('FAIL', who));
  if (pin === PIN_LALAI_) p.setProperty(pinKey_('TEMP', who), String(Date.now() + PIN_LALAI_JAM_ * 3600000));
  else p.deleteProperty(pinKey_('TEMP', who));
}

// 1. PIN biasa dalam Script Properties (PIN_SUAMI / PIN_ISTERI) -> hash.
// 2. Sekali sahaja: PIN 4 digit lama digantikan dengan PIN lalai 6 digit.
function migratePins_() {
  var p = props_();
  var perlu = function () { return !p.getProperty('PIN_V6') || PIN_WHO_.some(function (w) { return p.getProperty('PIN_' + w.toUpperCase()); }); };
  if (!perlu()) return;
  withLock_(10000, function () {
    if (!perlu()) return;
    var naik = !p.getProperty('PIN_V6');
    PIN_WHO_.forEach(function (w) {
      var key = 'PIN_' + w.toUpperCase(), raw = String(p.getProperty(key) || '').trim();
      if (PIN_RE_.test(raw)) pinSet_(w, raw);
      else if (naik) pinSet_(w, PIN_LALAI_);
      if (raw) p.deleteProperty(key);
    });
    if (naik) p.setProperty('PIN_V6', '1');
  });
}

function pinConfigured_(who) { return !!props_().getProperty(pinKey_('HASH', who)); }
function pinVer_(who) { return props_().getProperty(pinKey_('VER', who)) || '0'; }
function pinTemp_(who) { return Number(props_().getProperty(pinKey_('TEMP', who)) || 0); }   // masa tamat PIN lalai; 0 = PIN sendiri
function pinLemah_(pin) { return /^(\d)\1+$/.test(pin) || '01234567890'.indexOf(pin) > -1 || '09876543210'.indexOf(pin) > -1; }

// ---------- Kiraan PIN salah (login dan tukar PIN) ----------
function pinFail_(who) {
  var o = {};
  try { o = JSON.parse(props_().getProperty(pinKey_('FAIL', who)) || '{}') || {}; } catch (e) { o = {}; }
  if (o.d !== todayKey_()) { o.d = todayKey_(); o.n = 0; }
  return { d: o.d, n: Number(o.n) || 0, c: Number(o.c) || 0, u: Number(o.u) || 0 };   // hari, salah hari ini, berturut-turut, kunci hingga
}
function lockLeftSec_(who) { return Math.max(0, Math.ceil((pinFail_(who).u - Date.now()) / 1000)); }
function pinKunciTeks_(sec) { return sec >= 5400 ? Math.ceil(sec / 3600) + ' jam' : Math.ceil(sec / 60) + ' minit'; }

// Semak PIN dengan had cubaan. Mesti dipanggil di dalam withLock_. Pulangkan null jika betul, atau jawapan ralat.
function pinSemak_(who, pin) {
  var left = lockLeftSec_(who);
  if (left > 0) return { success: false, lockSec: left, message: 'Terlalu banyak PIN salah. Cuba lagi dalam ' + pinKunciTeks_(left) + '.' };
  var key = pinKey_('FAIL', who), o = pinFail_(who);
  if (PIN_RE_.test(String(pin)) && pinHash_(who, String(pin)) === props_().getProperty(pinKey_('HASH', who))) {
    if (o.c || o.u) { o.c = 0; o.u = 0; props_().setProperty(key, JSON.stringify(o)); }   // jumlah harian dikekalkan
    return null;
  }
  o.n++; o.c++;
  var mins = o.n >= PIN_MAX_DAY_ ? 24 * 60 : o.c >= PIN_MAX_FAIL_ ? PIN_LOCK_MIN_ : 0;
  if (mins) { o.c = 0; o.u = Date.now() + mins * 60000; }
  props_().setProperty(key, JSON.stringify(o));
  if (!mins) return { success: false, message: 'PIN salah. ' + Math.min(PIN_MAX_FAIL_ - o.c, PIN_MAX_DAY_ - o.n) + ' cubaan lagi.' };
  try {
    MailApp.sendEmail(ownerEmail_(), 'Hub Rumah: PIN ' + who + ' salah ' + o.n + ' kali hari ini',
      'PIN ' + who + ' dimasukkan dengan salah ' + o.n + ' kali hari ini. Cubaan terakhir: ' + fmt_(new Date(), 'dd/MM/yyyy HH:mm') + '.\n' +
      'Log masuk ' + who + ' dikunci ' + pinKunciTeks_(mins * 60) + '. Peranti yang sudah log masuk tidak terjejas.\n\n' +
      'Jika ini bukan anda atau pasangan, semak siapa yang ada URL app dan tukar PIN (Lagi > PIN & peranti).\n' +
      'Untuk membuka kunci: jalankan bukaKunciPin dari editor Apps Script.');
  } catch (e) {}
  return { success: false, lockSec: mins * 60, message: 'Terlalu banyak PIN salah. Log masuk ' + who + ' dikunci ' + pinKunciTeks_(mins * 60) + '.' };
}

// Jalankan dari editor untuk membuka kunci PIN kedua-dua orang
function bukaKunciPin() {
  if (!fromTriggerOrEditor_()) return { success: false, message: 'Hanya dari editor.' };
  PIN_WHO_.forEach(function (w) { props_().deleteProperty(pinKey_('FAIL', w)); });
  return { success: true };
}

function sessionKey_(token) { return 'SES_' + sha_(String(token)).substring(0, 40); }

function newSession_(who, dev) {
  var token = Utilities.getUuid() + Utilities.getUuid();
  var exp = Date.now() + SESSION_DAYS_ * 86400000;
  props_().setProperty(sessionKey_(token), JSON.stringify({ w: who, x: exp, v: pinVer_(who), d: str_(dev, 60), c: Date.now(), u: Date.now() }));
  return { token: token, exp: exp };
}

function readSession_(token) {
  if (!token || String(token).length < 40) return null;
  var raw = props_().getProperty(sessionKey_(token));
  if (!raw) return null;
  try {
    var s = JSON.parse(raw);
    if (s.x < Date.now() || s.v !== pinVer_(s.w)) { props_().deleteProperty(sessionKey_(token)); return null; }
    if (!s.u || Date.now() - s.u > 3600000) { s.u = Date.now(); try { props_().setProperty(sessionKey_(token), JSON.stringify(s)); } catch (e) {} }   // terakhir digunakan (dikemas kini sejam sekali)
    return s;
  } catch (e) { return null; }
}

function pruneSessions_() {
  var all = props_().getProperties(), now = Date.now();
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('PIN_LOCK') === 0) { props_().deleteProperty(k); return; }   // kunci versi lama
    if (k.indexOf('SES_') !== 0) return;
    try { var s = JSON.parse(all[k]); if (s.x < now || s.v !== pinVer_(s.w)) props_().deleteProperty(k); } catch (e) { props_().deleteProperty(k); }
  });
}

// ---------- Fungsi awam TANPA sesi (hanya untuk skrin PIN) ----------

function authStatus() {
  try { migratePins_(); } catch (e) {}
  var conf = {}, locks = {};
  PIN_WHO_.forEach(function (w) { conf[w] = pinConfigured_(w); locks[w] = lockLeftSec_(w); });
  return { success: true, configured: conf, locks: locks };
}

function login(who, pin, dev) {
  return withLock_(10000, function () {
    migratePins_();
    if (PIN_WHO_.indexOf(who) === -1) return { success: false, message: 'Pilih Suami atau Isteri.' };
    if (!pinConfigured_(who)) return { success: false, message: 'PIN ' + who + ' belum ditetapkan. Tetapkan PIN_' + who.toUpperCase() + ' (6 digit) dalam Script Properties.' };
    var temp = pinTemp_(who);
    if (temp && temp < Date.now()) return { success: false, message: 'PIN lalai ' + who + ' sudah tamat. Tetapkan PIN_' + who.toUpperCase() + ' (6 digit) dalam Script Properties.' };
    var salah = pinSemak_(who, pin);
    if (salah) return salah;
    try { pruneSessions_(); } catch (e) {}
    var ses = newSession_(who, dev);
    return { success: true, token: ses.token, exp: ses.exp, who: who, mustChange: !!temp };
  });
}

var CURRENT_SES_ = '';
// Q5: peranti yang log masuk
function sesiSenarai() {
  return api_(function () {
    var all = props_().getProperties(), now = Date.now(), out = [];
    Object.keys(all).forEach(function (k) {
      if (k.indexOf('SES_') !== 0) return;
      try {
        var s = JSON.parse(all[k]);
        if (s.x < now || s.v !== pinVer_(s.w)) return;
        out.push({ id: k.substring(4, 16), who: s.w, dev: s.d || 'Peranti tidak dikenali', created: s.c ? fmt_(new Date(s.c), 'dd/MM/yyyy') : '',
                   used: s.u ? fmt_(new Date(s.u), 'dd/MM/yyyy HH:mm') : '', usedTs: s.u || 0, me: k === CURRENT_SES_ });
      } catch (e) {}
    });
    out.sort(function (a, b) { return (b.me - a.me) || (b.usedTs - a.usedTs); });
    return { success: true, list: out };
  });
}
// id = 12 aksara kunci sesi, atau 'lain' = semua peranti lain milik saya
function sesiTamat(id) {
  return api_(function () {
    var all = props_().getProperties(), n = 0;
    Object.keys(all).forEach(function (k) {
      if (k.indexOf('SES_') !== 0 || k === CURRENT_SES_) return;
      var s; try { s = JSON.parse(all[k]); } catch (e) { return; }
      if (s.w !== CURRENT_WHO_) return;   // hanya sesi sendiri
      if (id === 'lain' || k.substring(4, 16) === String(id)) { props_().deleteProperty(k); n++; }
    });
    return { success: true, n: n };
  });
}

function logout(token) {
  try { props_().deleteProperty(sessionKey_(token)); } catch (e) {}
  return { success: true };
}

// SENARAI PUTIH: hanya fungsi di bawah boleh dipanggil oleh app melalui rpcCall. Fungsi lain, termasuk fungsi
// terbina JavaScript seperti eval, ditolak. Fungsi pelayan baharu yang dipanggil oleh Index.html MESTI ditambah di sini.
var RPC_ALLOW_ = {};
[
  'cutiSenarai setCutiNegeri setBakiPilih',
  'cukaiData cukaiTanda cukaiKumpul laporanTahun dapurLuput dapurTroli pukalData',
  'sampahSenarai sampahPulih',
  'notifData notifKunci notifUji',
  'jalanBuat jalanData jalanEdit jalanItem jalanTambah jalanTanda',
  'addSharedEvent addWishlist akaunSemak backupList backupNow backupRestore bilData billPaid budgetAnalytics budgetSummary',
  'changePin dapurBeli dapurData dapurDelete dapurHad dapurHantar dapurRekod dapurSave dapurSelesai dapurSet deleteSharedEvent',
  'deleteVehicle deleteWishlist dokData dokFail dokFailPadam dokPerbaharui exportExcel fetchDashboard fetchEvents fetchLog',
  'fetchWishlist fotoAmbil fotoSimpan getBackupStatus getReminderSettings getSchema getSolat hariIniData hiTunda hutangPaid',
  'importRecipe kadBayar kenderaanData kenderaanTemplat keretaFoto keretaFotoGet keretaKm keretaKmScan keretaPerbaharui',
  'kesihatanData laukData laukGuna laukStatus logActivity menuToShopping migrateVehicles migrateWishlistTasks modDelete modDone',
  'modList modSave parseEventWithOCR periodicDone rawatanFail rawatanFailPadam rawatanPadam rawatanSimpan rdData rdDuplikat rdFoto',
  'rdFotoPadam rdGambar rdPadam rdProfilSimpan rdSimpan recipeMatch recipeToShopping resepiData resepiFav resepiMasak rmData rmFoto',
  'rmFotoGet rmRosakStatus rmSiap rmTemplat rmUpload saveReceipt saveReminderSettings scanReceipt searchAll sekolahData',
  'sekolahSelesai semakKalendar semakSistem sendDigestNow sesiSenarai sesiTamat setBackupEmail setBackupSchedule setSolatZone setTemaRingkasan',
  'tabungData tabungKeluar tabungSimpan takwimFail takwimSave takwimScan tarikhList telegramCheckNow telegramGroupSettings',
  'telegramGroupUnlink telegramPairCode telegramSetup telegramStatus telegramUnlink temujanjiPadam temujanjiSimpan tgNotif',
  'toggleWishlistStatus tugasLangkah tugasLangkau tugasSiap tugasTabung tugasTambahBanyak tugasTemplat txnSave updateSharedEvent',
  'updateWishlist uploadDokumen uploadReceipt vaksinTanda vaksinTandaBanyak wlBatal wlBeli wlData wlTabung'
].join(' ').split(' ').forEach(function (n) { RPC_ALLOW_[n] = true; });

// Fungsi yang merekod wang atau menambah rekod: app menghantar kod unik (rid) bagi setiap permintaan.
// Permintaan yang diulang dengan kod sama (sambungan lambat, Refresh) mendapat jawapan asal dan tidak direkod sekali lagi.
var RPC_SEKALI_ = {};
('billPaid hutangPaid kadBayar tabungSimpan tabungKeluar txnSave modSave periodicDone rmSiap wlBeli tugasSiap dapurSelesai ' +
 'keretaPerbaharui dokPerbaharui rawatanSimpan').split(' ').forEach(function (n) { RPC_SEKALI_[n] = true; });

function sekali_(rid, fn) {
  var ck = 'rid:' + CURRENT_WHO_ + ':' + rid, cache = CacheService.getScriptCache(), out;
  try {
    out = withLock_(25000, function () {
      var ada = cache.get(ck);
      if (ada) { var o = JSON.parse(ada); o.ulang = true; return o; }
      var r = fn();
      if (r && r.success) { try { SpreadsheetApp.flush(); cache.put(ck, JSON.stringify(r), 1800); } catch (e) { console.error('rid', e); } }
      return r;
    });
  } catch (e) {
    // sibuk: app menyimpan kod yang sama untuk cubaan seterusnya
    return { success: false, sibuk: true, message: 'Pelayan sibuk. Cuba lagi sebentar. (' + tapisRahsia_(e && e.message || e) + ')' };
  }
  selepasTulis_();
  return out;
}

// Pintu masuk tunggal untuk app: sahkan sesi, kemudian jalankan fungsi yang diminta.
function rpcCall(token, name, args, rid) {
  var s = readSession_(token);
  if (!s) return { success: false, auth: true, message: 'Sesi tamat. Sila masukkan PIN.' };
  name = String(name || '');
  if (RPC_ALLOW_[name] !== true || typeof globalThis[name] !== 'function') {
    return { success: false, message: 'Fungsi tidak dibenarkan: ' + name };
  }
  // PIN lalai: tiada apa-apa boleh dibuka sehingga PIN sendiri dicipta
  if (name !== 'changePin' && pinTemp_(s.w)) return { success: false, auth: true, message: 'Cipta PIN baharu dahulu.' };
  var fn = globalThis[name];
  AUTH_OK_ = true;
  CURRENT_WHO_ = s.w;
  CURRENT_SES_ = sessionKey_(token);
  SAMPAH_KUMP_ = '';
  var jalan = function () { return fn.apply(null, Array.isArray(args) ? args : []); };
  try { return RPC_SEKALI_[name] === true && /^[a-z0-9]{10,40}$/.test(String(rid || '')) ? sekali_(String(rid), jalan) : jalan(); }
  finally { AUTH_OK_ = false; CURRENT_WHO_ = ''; CURRENT_SES_ = ''; }
}

// Identiti log masuk semasa (untuk paparan)
function whoAmI() { return api_(function () { return { success: true, who: CURRENT_WHO_ }; }); }

// Tukar PIN sendiri atau pasangan. Perlu PIN semasa ORANG YANG LOG MASUK (had cubaan sama seperti log masuk).
function changePin(target, currentPin, newPin) {
  return api_(function () {
    return withLock_(10000, function () {
      if (PIN_WHO_.indexOf(target) === -1) throw new Error('Sasaran tidak sah.');
      newPin = String(newPin);
      if (!PIN_RE_.test(newPin)) throw new Error('PIN baharu mesti 6 digit nombor.');
      if (pinLemah_(newPin)) throw new Error('PIN terlalu mudah diteka. Pilih PIN lain.');
      if (pinTemp_(CURRENT_WHO_) && target !== CURRENT_WHO_) throw new Error('Cipta PIN anda sendiri dahulu.');
      var salah = pinSemak_(CURRENT_WHO_, currentPin);
      if (salah) return salah;
      pinSet_(target, newPin);   // semua peranti sasaran perlu log masuk semula
      var out = { success: true, target: target };
      if (target === CURRENT_WHO_) { var ses = newSession_(target, currentDev_()); out.token = ses.token; out.exp = ses.exp; }
      return out;
    });
  });
}
function currentDev_() { try { return JSON.parse(props_().getProperty(CURRENT_SES_)).d || ''; } catch (e) { return ''; } }

// ---------- Pengesahan pencetus & editor ----------
// Fungsi pencetus (sendDailyDigest, weeklyBackup) juga awam; pastikan ia dipanggil oleh pencetus sebenar
// projek ini atau oleh pemilik dari editor, bukan oleh pelawat app.
function fromTriggerOrEditor_(e) {
  if (e && e.triggerUid) {
    try { if (ScriptApp.getProjectTriggers().some(function (t) { return t.getUniqueId() === String(e.triggerUid); })) return true; } catch (x) {}
  }
  try {
    var a = Session.getActiveUser().getEmail(), o = Session.getEffectiveUser().getEmail();
    return !!a && a === o;
  } catch (x2) { return false; }
}
