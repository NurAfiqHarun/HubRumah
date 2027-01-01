/**
 * MODUL TAMBAHAN (fail baharu): Tugasan, Menu Mingguan, Tarikh Penting, Bil, Belanja & Bajet, Tabung,
 * Tumbesaran, Sekolah, Kenderaan, Penyelenggaraan Rumah, Resepi, Sejarah Aktiviti,
 * halaman Hari Ini, carian, dan peringatan harian (e-mel / Telegram).
 *
 * Fail ini berkongsi fungsi pembantu dengan Code.gs (api_, write_, getSheet_, readRows_, dsb).
 *
 * TETAPAN PILIHAN (Project Settings > Script Properties):
 *   REMINDER_EMAILS     - e-mel penerima ringkasan harian, dipisah koma (lalai: e-mel pemilik skrip)
 *   TELEGRAM_BOT_TOKEN  - token bot Telegram (pilihan)
 *   TELEGRAM_CHAT_ID    - ID sembang Telegram (pilihan)
 *   DAPURKU_V1          - tanda pindahan DapurKu sudah dibuat (jangan ubah)
 *   CUTI_NEGERI         - negeri untuk cuti umum (ditetapkan dalam app: Kalendar)
 *   SOLAT_ZONE          - zon waktu solat JAKIM (ditetapkan dalam app: Lagi > Waktu Solat)
 *   DOCS_FOLDER_ID      - folder Drive untuk Dokumen Penting (dicipta automatik)
 *   DOCS_SHARE_WITH     - e-mel (dipisah koma) yang boleh melihat folder dokumen, cth. e-mel isteri (pilihan)
 * Suis hidup/mati E-mel & Telegram, serta waktu hantar, ditetapkan dalam app: tab Lagi > Peringatan Harian.
 * Pada kali pertama, jalankan setupDailyReminder() sekali dari editor untuk memberi kebenaran (e-mel & pencetus).
 *
 * PENTING: medan baharu dalam MODULES_ mesti SENTIASA ditambah di HUJUNG senarai fields.
 * Lajur Sheet mengikut susunan medan; menyisip di tengah akan menyebabkan data lama tersalah lajur.
 */

var VERSI_MODUL_ = '2027-01-01c';   // mesti sama dengan VERSI_CODE_ (Code.gs) dan VERSI_UI (Index.html)

var EXP_CATS_ = ['Dapur', 'Anak', 'Bil', 'Kenderaan', 'Rumah', 'Makan Luar', 'Kesihatan', 'Pendidikan', 'Lain-lain'];
var DAYS_MY_ = ['Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu', 'Ahad'];
// DapurKu: zon simpanan di rumah dan lorong pasar raya untuk senarai beli
var DK_ZONES_ = ['Chiller', 'Freezer', 'Pantry Kering', 'Rak Rempah', 'Bawah Sinki', 'Barang Anak', 'Lauk Dimasak'];
var DK_LANES_ = ['Barang Basah & Sejuk', 'Sayur & Buah', 'Barang Kering & Sos', 'Pencuci & Keperluan'];
var DK_STATUS_ = ['Ada', 'Sikit', 'Habis'];
var SK_ULANG_ = ['Sekali', 'Bulanan', 'Setiap 3 bulan', 'Setiap 6 bulan', 'Tahunan'];
var SK_ULANG_BULAN_ = { 'Bulanan': 1, 'Setiap 3 bulan': 3, 'Setiap 6 bulan': 6, 'Tahunan': 12 };
var TEMPAT_JENIS_ = ['Taska', 'Tadika', 'Sekolah Rendah', 'Sekolah Menengah', 'Sekolah Agama', 'Tuisyen', 'Pengasuh', 'Lain-lain'];

var LOG_SHEET_ = { name: 'Log_Aktiviti', headers: ['Masa', 'Modul', 'Tindakan', 'Butiran', 'Oleh'], numeric: [], dateCols: [], prefix: 'lg_' };

function fld_(k, l, t, o) {
  var f = { k: k, l: l, t: t };
  for (var x in (o || {})) f[x] = o[x];
  return f;
}

var MODULES_ = {
  tugasan: {
    title: 'Tugasan', sheet: 'Tugasan_Rumah', prefix: 'tg_', statusField: true,
    titleOf: function (o) { return o.title; },
    fields: [
      fld_('title', 'Tugasan', 'text', { req: true, ph: 'cth: Mop lantai, Cat semula bilik' }),
      fld_('owner', 'Ditugaskan kepada', 'select', { opts: ['Bergilir', 'Suami', 'Isteri', 'Bersama'] }),
      fld_('repeat', 'Ulangan', 'select', { opts: ['Sekali', 'Harian', 'Mingguan', 'Bulanan', 'Tahunan', 'Hari tertentu'] }),
      fld_('due', 'Tarikh akhir / seterusnya', 'date'),
      fld_('status', 'Status', 'select', { opts: ['pending', 'completed'], hide: true }),
      fld_('lastDone', 'Terakhir siap', 'date', { hide: true }),
      fld_('note', 'Catatan', 'text', { max: 300 }),
      fld_('anchor', 'Hari asal (auto)', 'num', { hide: true, fmt: '0' }),   // elak tarikh beranjak (31hb -> 28hb)
      fld_('category', 'Jenis', 'select', { opts: ['Kerja rumah', 'Projek / ingin dibuat', 'Urusan', 'Kerja ofis'] }),
      fld_('link', 'Pautan (pilihan)', 'url', { ph: 'https://...' }),
      fld_('remind', 'Ingatkan (hari awal)', 'num', { def: 1, fmt: '0', half: true }),
      fld_('every', 'Setiap berapa (cth. 2 = setiap 2 minggu)', 'num', { fmt: '0', half: true }),
      fld_('days', 'Hari dalam minggu (Hari tertentu)', 'text', { max: 20 }),          // "1,4" = Isnin & Khamis
      fld_('turn', 'Giliran', 'select', { opts: ['Suami', 'Isteri'], blank: true, hide: true }),
      fld_('hist', 'Sejarah', 'text', { max: 400, hide: true }),                      // "tarikh|siapa|s;..." (s = langkau)
      fld_('doneBy', 'Disiapkan oleh', 'text', { max: 20, hide: true }),
      fld_('steps', 'Langkah (satu baris satu langkah)', 'long', { max: 2000 }),      // baris siap bermula "✓ "
      fld_('cost', 'Anggaran kos (RM)', 'num', { fmt: '0.00', half: true }),
      fld_('goalId', 'Tabung', 'text', { max: 40, hide: true })
    ],
    beforeSave: function (v) {
      var n = Number(v.every);
      v.every = n >= 2 ? Math.min(52, Math.round(n)) : '';
      if (v.repeat === 'Hari tertentu') {
        var ds = String(v.days || '').split(/[^1-7]+/).filter(Boolean).map(Number).filter(function (d, i, a) { return a.indexOf(d) === i; }).sort();
        if (!ds.length) throw new Error('Pilih sekurang-kurangnya satu hari dalam minggu.');
        v.days = ds.join(',');
        if (!v.due) v.due = tgsNextDay_(v.days, addDays_(todayKey_(), -1));
      } else v.days = '';
      if (v.owner === 'Bergilir') { if (v.turn !== 'Suami' && v.turn !== 'Isteri') v.turn = CURRENT_WHO_ === 'Isteri' ? 'Isteri' : 'Suami'; }
      else v.turn = '';
      if (v.status !== 'completed') v.doneBy = v.doneBy && v.repeat !== 'Sekali' ? v.doneBy : '';
      fixAnchor_(v, 'due');
    },
    derive: function (o) {
      var st = String(o.steps || '').split('\n').filter(function (x) { return x.trim(); });
      return { dueDate: (o.status !== 'completed' && o.due) ? o.due : '', remind: o.remind === '' ? 1 : o.remind,
               who: o.owner === 'Bergilir' ? (o.turn || '') : o.owner,
               stepN: st.length, stepDone: st.filter(function (x) { return /^✓/.test(x.trim()); }).length };
    }
  },
  // Barang dapur (DapurKu). "Tetap" = barang inventori; "Sekali" = item sekali beli dalam Senarai Beli.
  dapur: {
    title: 'Barang Dapur', sheet: 'Dapur_Barang', prefix: 'dp_',
    titleOf: function (o) { return o.name; },
    fields: [
      fld_('name', 'Nama barang', 'text', { req: true, max: 80, ph: 'cth: Telur Gred B' }),
      fld_('zone', 'Zon simpanan', 'select', { opts: DK_ZONES_, blank: true, half: true }),
      fld_('lane', 'Lorong pasar raya', 'select', { opts: DK_LANES_, half: true }),
      fld_('status', 'Status', 'select', { opts: DK_STATUS_ }),
      fld_('expiry', 'Tarikh luput', 'date', { half: true }),
      fld_('price', 'Anggaran harga (RM)', 'num', { fmt: '0.00', half: true }),
      fld_('brand', 'Jenama wajib', 'text', { max: 80, ph: 'cth: Kicap Kipas Udang' }),
      fld_('note', 'Nota spesifik', 'text', { max: 200, ph: 'cth: Label MERAH, BUKAN masin' }),
      fld_('kind', 'Jenis', 'select', { opts: ['Tetap', 'Sekali'], hide: true }),
      fld_('cart', 'Dalam troli', 'select', { opts: ['Ya'], blank: true, hide: true }),
      fld_('updated', 'Dikemas kini', 'text', { max: 40, hide: true }),
      fld_('by', 'Oleh', 'text', { max: 20, hide: true })
    ]
  },
  menu: {
    title: 'Menu Minggu', sheet: 'Menu_Mingguan', prefix: 'mn_',
    titleOf: function (o) { return o.day + ' - ' + o.dish; },
    fields: [
      fld_('day', 'Hari', 'select', { opts: DAYS_MY_ }),
      fld_('meal', 'Waktu', 'select', { opts: ['Tengah Hari', 'Malam'] }),
      fld_('dish', 'Menu', 'text', { req: true, ph: 'cth: Nasi ayam' }),
      fld_('ingredients', 'Bahan (asing dengan koma atau baris baru)', 'long', { ph: 'cth: ayam, beras, halia', max: 2000 }),
      fld_('recipeId', 'ID resepi', 'text', { hide: true, max: 60 })   // pautan ke Resepi (jika dipilih dari resepi)
    ]
  },
  penting: {
    title: 'Tarikh (Kesihatan & Lain-lain)', sheet: 'Tarikh_Penting', prefix: 'tp_', statusField: true,
    titleOf: function (o) { return o.title; },
    fields: [
      fld_('title', 'Tajuk', 'text', { req: true, ph: 'cth: Vaksin 6 bulan' }),
      fld_('category', 'Kategori', 'select', { opts: ['Vaksin', 'Temujanji Doktor', 'Kesihatan', 'Urusan', 'Lain-lain', 'Road Tax', 'Insurans', 'Bil', 'Hari Lahir'] }),
      fld_('who', 'Untuk', 'select', { opts: ['Keluarga', 'Anak', 'Suami', 'Isteri'] }),
      fld_('date', 'Tarikh', 'date', { req: true }),
      fld_('repeat', 'Ulangan', 'select', { opts: ['Tiada', 'Tahunan', 'Bulanan'], half: true }),
      fld_('remind', 'Ingatkan (hari awal)', 'num', { def: 7, fmt: '0', half: true }),
      fld_('status', 'Status', 'select', { opts: ['pending', 'completed'], hide: true }),
      fld_('note', 'Catatan', 'text', { max: 300 })
    ],
    derive: function (o, today) {
      var due = '';
      if (o.date) {
        if (o.repeat === 'Tahunan' || o.repeat === 'Bulanan') {
          var step = o.repeat === 'Tahunan' ? 12 : 1, d = o.date, n = 0;
          while (d < today && n < 600) { n++; d = addMonths_(o.date, step * n); }
          due = d;
        } else if (o.status !== 'completed') {
          due = o.date;
        }
      }
      return { dueDate: due, remind: o.remind === '' ? 7 : o.remind };
    }
  },
  bil: {
    title: 'Bil & Langganan', sheet: 'Bil_Langganan', prefix: 'bl_',
    titleOf: function (o) { return o.title + (o.amount !== '' ? ' (RM ' + Number(o.amount).toFixed(2) + ')' : ''); },
    fields: [
      fld_('title', 'Nama bil / langganan', 'text', { req: true, ph: 'cth: TNB, Netflix' }),
      fld_('amount', 'Jumlah (RM)', 'num', { req: true, fmt: '0.00', half: true }),
      fld_('cycle', 'Kitaran', 'select', { opts: ['Bulanan', 'Tahunan', 'Mingguan', 'Setiap 2 bulan', 'Setiap 3 bulan', 'Setiap 6 bulan'], half: true }),
      fld_('due', 'Tarikh akhir seterusnya', 'date', { req: true }),
      fld_('payer', 'Dibayar oleh', 'select', { opts: ['Auto-debit', 'Suami', 'Isteri'] }),
      fld_('note', 'Catatan', 'text', { max: 300 }),
      fld_('anchor', 'Hari asal (auto)', 'num', { hide: true, fmt: '0' }),   // elak tarikh beranjak (31hb -> 28hb)
      fld_('pocket', 'Dari poket', 'select', { opts: ['Bersama', 'Suami', 'Isteri'], hide: true }),
      fld_('remind', 'Ingatkan (hari awal)', 'num', { def: 5, fmt: '0', half: true }),
      fld_('category', 'Kategori Bajet', 'cat'),
      fld_('autoAccount', 'Akaun auto-debit', 'text', { max: 60 }),
      fld_('active', 'Status', 'select', { opts: ['Aktif', 'Dihentikan'], half: true })
    ],
    beforeSave: function (v) {
      fixAnchor_(v, 'due');
      if (v.payer === 'Auto-debit' && !v.autoAccount) throw new Error('Pilih akaun auto-debit.');
      if (v.payer !== 'Auto-debit') v.autoAccount = '';
    },
    derive: function (o) { return { dueDate: o.active === 'Dihentikan' ? '' : o.due, remind: o.remind === '' ? 5 : o.remind }; }
  },
  belanja: {
    title: 'Belanja', sheet: 'Belanja', prefix: 'bj_',
    titleOf: function (o) { return (o.note || o.category) + ' (RM ' + Number(o.amount || 0).toFixed(2) + ')'; },
    fields: [
      fld_('date', 'Tarikh', 'date', { req: true, half: true }),
      fld_('amount', 'Jumlah (RM)', 'num', { req: true, fmt: '0.00', half: true, neg: true }),   // negatif hanya untuk Pelarasan
      fld_('category', 'Kategori', 'cat'),
      fld_('note', 'Catatan', 'text', { max: 200, ph: 'cth: Pasar raya' }),
      fld_('who', 'Oleh', 'select', { opts: ['Suami', 'Isteri'], blank: true }),
      fld_('items', 'Senarai barang (dari resit)', 'long', { max: 3000 }),
      fld_('receipt', 'Gambar resit', 'url', { ph: 'Pautan Google Drive' }),
      // --- Buku transaksi (bajet) ---
      fld_('type', 'Jenis', 'select', { opts: ['Perbelanjaan', 'Pendapatan', 'Pindahan', 'Pelarasan'] }),
      fld_('pocket', 'Poket', 'select', { opts: ['Bersama', 'Suami', 'Isteri'], hide: true }),
      fld_('account', 'Akaun', 'text', { max: 60, hide: true }),
      fld_('toAccount', 'Ke akaun', 'text', { max: 60, hide: true }),
      fld_('ref', 'Rujukan auto', 'text', { max: 80, hide: true }),   // cth. GAJI:2026-12-21:Suami
      fld_('vehicleId', 'Kenderaan', 'text', { max: 60, hide: true }),   // kos ikut kenderaan (kategori Kenderaan)
      // --- Fail Cukai (lihat CUKAI_KAT_) ---
      fld_('tax', 'Pelepasan cukai', 'text', { max: 20, hide: true }),
      fld_('taxAmt', 'Jumlah tuntutan cukai', 'num', { fmt: '0.00', hide: true }),   // kosong = jumlah penuh
      fld_('taxWho', 'Cukai dituntut oleh', 'text', { max: 20, hide: true }),
      fld_('tel', 'Kod telefon', 'text', { max: 40, hide: true })   // kod unik daripada app: belanja yang dihantar semula tidak direkod dua kali
    ]
  },
  bajet: {
    title: 'Bajet Bulanan', sheet: 'Bajet', prefix: 'bg_', uniqueKey: 'category',
    titleOf: function (o) { return o.category + ' (had RM ' + Number(o.limit || 0).toFixed(2) + ')'; },
    fields: [
      fld_('category', 'Kategori', 'cat'),
      fld_('limit', 'Had setiap tempoh gaji (RM)', 'num', { req: true, fmt: '0.00' })
    ]
  },
  tabung: {
    title: 'Tabung & Sasaran', sheet: 'Tabung', prefix: 'tb_',
    titleOf: function (o) { return o.title; },
    fields: [
      fld_('title', 'Nama sasaran', 'text', { req: true, ph: 'cth: Dana kecemasan' }),
      fld_('target', 'Sasaran (RM)', 'num', { req: true, fmt: '0.00', half: true }),
      fld_('saved', 'Terkumpul sebelum ini (RM)', 'num', { def: 0, fmt: '0.00', half: true }),
      fld_('targetDate', 'Tarikh sasaran', 'date'),
      fld_('note', 'Catatan', 'text', { max: 300 }),
      fld_('monthly', 'Simpan setiap bulan (RM)', 'num', { fmt: '0.00', half: true, ph: 'Bayar diri dahulu' }),
      fld_('pocket', 'Dari poket', 'select', { opts: ['Bersama', 'Suami', 'Isteri'], hide: true }),
      fld_('owner', 'Milik', 'select', { opts: ['Bersama', 'Suami', 'Isteri'], half: true }),
      fld_('account', 'Akaun simpanan', 'text', { max: 60 })
    ]
  },
  tumbesaran: {
    title: 'Tumbesaran Anak', sheet: 'Tumbesaran', prefix: 'tm_',
    titleOf: function (o) { return o.child + ' (' + o.date + ')'; },
    fields: [
      fld_('child', 'Nama anak', 'text', { req: true, max: 50 }),
      fld_('date', 'Tarikh', 'date', { req: true }),
      fld_('weight', 'Berat (kg)', 'num', { fmt: '0.0', half: true }),
      fld_('height', 'Tinggi (cm)', 'num', { fmt: '0.0', half: true }),
      fld_('head', 'Lilitan kepala (cm)', 'num', { fmt: '0.0' }),
      fld_('note', 'Catatan', 'text', { max: 300 })
    ]
  },
  sekolah: {
    title: 'Tadika / Sekolah', sheet: 'Sekolah', prefix: 'sk_', statusField: true,
    titleOf: function (o) { return o.child + ': ' + o.title; },
    fields: [
      fld_('child', 'Nama anak', 'text', { req: true, max: 50 }),
      fld_('type', 'Jenis', 'select', { opts: ['Yuran', 'Aktiviti', 'Barang Dibawa', 'Lain-lain', 'Jadual', 'Cuti'] }),   // "Jadual" lama sahaja
      fld_('title', 'Butiran', 'text', { req: true, ph: 'cth: Yuran Disember' }),
      fld_('date', 'Tarikh', 'date', { half: true }),
      fld_('amount', 'Jumlah (RM)', 'num', { fmt: '0.00', half: true }),
      fld_('status', 'Status', 'select', { opts: ['pending', 'completed'], hide: true }),
      fld_('note', 'Catatan', 'text', { max: 300 }),
      fld_('remind', 'Ingatkan (hari awal)', 'num', { def: 5, fmt: '0', half: true }),
      fld_('repeat', 'Ulangan', 'select', { opts: SK_ULANG_, half: true }),
      fld_('manager', 'Diurus oleh', 'select', { opts: ['Bersama', 'Suami', 'Isteri'], half: true }),
      fld_('place', 'Tempat', 'text', { max: 80 }),
      fld_('endDate', 'Hingga (pilihan)', 'date', { half: true })
    ],
    // Cuti tidak memerlukan tindakan: tidak masuk senarai peringatan
    derive: function (o) { return { dueDate: (o.type !== 'Cuti' && o.status !== 'completed' && o.date) ? o.date : '', remind: o.remind === '' ? 5 : o.remind }; }
  },
  kenderaan: {
    title: 'Penyelenggaraan Kenderaan', sheet: 'Kenderaan', prefix: 'kd_',
    titleOf: function (o) { return o.vehicle + ' - ' + o.service + (o.dueBy === 'km' && o.nextKm !== '' ? ' (' + kmFmt_(o.nextKm) + ' km)' : ''); },
    fields: [
      fld_('vehicle', 'Kenderaan', 'text', { req: true, max: 60, ph: 'cth: Myvi WXX 1234' }),
      // Road tax & insurans kini pada kenderaan itu sendiri (KENDERAAN_V2)
      fld_('service', 'Jenis', 'select', { opts: ['Servis Berkala', 'Minyak Hitam', 'Tayar', 'Bateri', 'Brek', 'Rantai & Sproket', 'Lain-lain'] }),
      fld_('lastDate', 'Tarikh terakhir dibuat', 'date', { half: true }),
      fld_('lastKm', 'Odometer (km)', 'num', { fmt: '0', half: true }),
      fld_('everyMonths', 'Ulang setiap (bulan)', 'num', { fmt: '0', half: true }),
      fld_('everyKm', 'Ulang setiap (km)', 'num', { fmt: '0', half: true }),
      fld_('cost', 'Kos terakhir (RM)', 'num', { fmt: '0.00' }),
      fld_('note', 'Catatan', 'text', { max: 300 }),
      fld_('vehicleId', 'ID kenderaan', 'text', { hide: true, max: 60 }),   // pautan ke Senarai Kenderaan
      fld_('remind', 'Ingatkan (hari awal)', 'num', { def: 30, fmt: '0', half: true })
    ],
    // Q1: tarikh tiba = yang lebih awal antara tarikh dan anggaran tarikh km (purata km sehari)
    derive: function (o, today) {
      var nd = (o.lastDate && o.everyMonths) ? addMonths_(o.lastDate, o.everyMonths) : '';
      var nk = (o.lastKm !== '' && o.everyKm) ? o.lastKm + o.everyKm : '';
      var car = o.vehicleId ? krInfo_()[o.vehicleId] : null, kmDate = '', kmLeft = '';
      if (nk !== '' && car && car.odometer !== '') {
        kmLeft = nk - car.odometer;
        if (car.rate > 0 && car.kmDate) kmDate = addDays_(car.kmDate, Math.floor(kmLeft / car.rate));
        else if (kmLeft <= 0) kmDate = car.kmDate || today;
      }
      var due = nd, by = nd ? 'tarikh' : '';
      if (kmDate && (!due || kmDate < due)) { due = kmDate; by = 'km'; }
      if (o.service === 'Road Tax' || o.service === 'Insurans') due = '';   // rekod lama sebelum pindahan
      return { nextDate: nd, nextKm: nk, kmLeft: kmLeft, kmDate: kmDate, dueBy: due ? by : '', dueDate: due, remind: o.remind === '' ? 30 : o.remind };
    }
  },
  rumah: {
    title: 'Penyelenggaraan Rumah', sheet: 'Penyelenggaraan', prefix: 'pr_',
    titleOf: function (o) { return o.title; },
    fields: [
      fld_('title', 'Tugasan', 'text', { req: true, ph: 'cth: Servis aircond' }),
      fld_('lastDate', 'Tarikh terakhir dibuat', 'date', { half: true }),
      fld_('everyMonths', 'Ulang setiap (bulan)', 'num', { fmt: '0', half: true }),
      fld_('cost', 'Kos terakhir (RM)', 'num', { fmt: '0.00' }),
      fld_('note', 'Catatan', 'text', { max: 300 }),
      fld_('remind', 'Ingatkan (hari awal)', 'num', { def: 14, fmt: '0', half: true }),
      fld_('area', 'Kawasan', 'select', { opts: ['Seluruh rumah', 'Dapur', 'Ruang tamu', 'Bilik tidur', 'Bilik air', 'Luar rumah', 'Bumbung & siling', 'Lain-lain'], half: true }),
      fld_('assetId', 'Peralatan', 'text', { hide: true, max: 60 }),
      fld_('vendor', 'Tukang / syarikat', 'text', { max: 60, half: true, ph: 'cth: Kedai Aircond' }),
      fld_('vendorPhone', 'Telefon tukang', 'text', { max: 20, half: true, ph: 'cth: 0123456789' }),
      fld_('hist', 'Sejarah', 'text', { hide: true, max: 1500 })   // "tarikh|kos|tukang|resit;..." (8 terakhir)
    ],
    derive: function (o) {
      var nd = (o.lastDate && o.everyMonths) ? addMonths_(o.lastDate, o.everyMonths) : '';
      return { nextDate: nd, dueDate: nd, remind: o.remind === '' ? 14 : o.remind };
    }
  },
  resepi: {
    title: 'Resepi', sheet: 'Resepi', prefix: 'rs_',
    titleOf: function (o) { return o.title; },
    fields: [
      fld_('title', 'Nama resepi', 'text', { req: true }),
      fld_('category', 'Kategori', 'select', { opts: ['Utama', 'Sarapan', 'Lauk Anak', 'Snek', 'Lain-lain'] }),
      fld_('ingredients', 'Bahan (asing dengan koma atau baris baru)', 'long', { req: true, max: 2000 }),
      fld_('steps', 'Cara memasak', 'long', { max: 6000 }),
      fld_('source', 'Sumber (TikTok / Facebook / laman web)', 'url', { ph: 'https://...' }),
      fld_('servings', 'Hidangan (orang)', 'num', { fmt: '0', half: true }),
      fld_('time', 'Masa memasak (minit)', 'num', { fmt: '0', half: true }),
      fld_('photo', 'Gambar', 'text', { hide: true, max: 80 }),
      fld_('fav', 'Kegemaran', 'text', { hide: true, max: 5 }),
      fld_('lastCooked', 'Terakhir dimasak', 'date', { hide: true }),
      fld_('cookCount', 'Kali dimasak', 'num', { hide: true, fmt: '0' })
    ]
  }
};

// ---------- Modul tambahan: Dokumen Penting & Takwim Keluarga ----------
MODULES_.dokumen = {
  title: 'Dokumen Penting', sheet: 'Dokumen', prefix: 'dk_',
  titleOf: function (o) { return o.title + (o.holder ? ' (' + o.holder + ')' : ''); },
  fields: [
    fld_('title', 'Nama dokumen', 'text', { req: true, max: 100, ph: 'cth: Pasport, Polisi Takaful Anak' }),
    fld_('category', 'Kategori', 'select', { opts: ['IC / MyKad', 'Sijil Lahir', 'Pasport', 'Lesen Memandu', 'Sijil Nikah', 'Insurans / Takaful', 'Geran Kenderaan', 'Hartanah', 'Kewangan / Bank', 'Kesihatan', 'Pendidikan', 'Wasiat / Hibah', 'Lain-lain'] }),
    fld_('holder', 'Pemilik', 'text', { max: 60, ph: 'cth: Suami, Isteri', half: true }),
    fld_('number', 'No. dokumen / polisi', 'text', { max: 60, half: true }),
    fld_('link', 'Fail (Google Drive)', 'url', { upload: true, ph: 'Pautan Drive, atau pilih fail di bawah' }),
    fld_('expiry', 'Tarikh luput', 'date', { half: true }),
    fld_('remind', 'Ingatkan (hari awal)', 'num', { def: 30, fmt: '0', half: true }),
    fld_('note', 'Catatan', 'text', { max: 300, ph: 'cth: Salinan asal dalam fail biru, laci bilik' }),
    fld_('files', 'Fail', 'text', { hide: true, max: 3000 })   // JSON [{u,n,d}] hingga 5 fail
  ],
  derive: function (o) { return { dueDate: o.expiry || '', remind: o.remind === '' ? 30 : o.remind }; }
};

// ---------- Wishlist (sheet lama "Wishlist", lajur ikut kedudukan asal + lajur baharu di hujung) ----------
MODULES_.wishlist = {
  title: 'Wishlist', sheet: 'Wishlist', prefix: 'w_',
  titleOf: function (o) { return o.item; },
  fields: [
    fld_('item', 'Nama barang', 'text', { req: true, max: 200, ph: 'cth: Kerusi kereta bayi' }),
    fld_('category', 'Untuk', 'select', { opts: ['Anak', 'Suami', 'Isteri', 'Rumah', 'Bersama'], half: true }),
    fld_('type', 'Jenis', 'text', { hide: true, max: 20 }),
    fld_('link', 'Pautan (Shopee / Lazada)', 'url', { ph: 'https://...' }),
    fld_('image', 'Gambar', 'text', { hide: true, max: 50000 }),
    fld_('status', 'Status', 'text', { hide: true, max: 20 }),
    fld_('doneDate', 'Tarikh dibeli', 'date', { hide: true }),
    fld_('price', 'Harga dibeli (RM)', 'num', { hide: true, fmt: '0.00' }),
    fld_('desc', 'Penerangan', 'long', { max: 1000, ph: 'Saiz, warna, model, sebab mahu…' }),
    fld_('priority', 'Keutamaan', 'select', { opts: ['Mahu', 'Perlu'], half: true }),
    fld_('targetDate', 'Sasaran beli sebelum', 'date', { half: true }),
    fld_('estimate', 'Anggaran harga (RM)', 'num', { fmt: '0.00', half: true }),
    fld_('goalId', 'Tabung', 'text', { hide: true, max: 60 }),
    fld_('account', 'Akaun', 'text', { hide: true, max: 60 })
  ],
  beforeSave: function (v) { if (!v.type) v.type = 'Barang'; if (!v.status) v.status = 'pending'; }
};

MODULES_.keluarga = {
  title: 'Keluarga (hari lahir & ulang tahun)', sheet: 'Takwim_Keluarga', prefix: 'kk_',
  titleOf: function (o) {
    var icon = o.occasion === 'Hari Lahir' ? '🎂' : (o.occasion === 'Ulang Tahun Perkahwinan' ? '💍' : '📅');
    var what = o.occasion === 'Hari Lahir' ? 'Hari lahir ' : (o.occasion === 'Ulang Tahun Perkahwinan' ? 'Ulang tahun perkahwinan ' : (o.occasion + ': '));
    return icon + ' ' + what + o.name + (o.years ? ' (' + o.years + ' tahun)' : '');
  },
  fields: [
    fld_('name', 'Nama', 'text', { req: true, max: 80, ph: 'cth: Mak, Ayah, Kakak' }),
    fld_('occasion', 'Majlis', 'select', { opts: ['Hari Lahir', 'Ulang Tahun Perkahwinan', 'Lain-lain'], half: true }),
    fld_('relation', 'Hubungan', 'select', { opts: ['Ibu Bapa', 'Mertua', 'Adik-beradik', 'Ipar', 'Anak', 'Anak Saudara', 'Datuk Nenek', 'Sepupu', 'Kawan', 'Lain-lain'], half: true }),
    fld_('side', 'Belah', 'select', { opts: ['Belah Suami', 'Belah Isteri', 'Keluarga Kita'], half: true }),
    fld_('remind', 'Ingatkan (hari awal)', 'num', { def: 7, fmt: '0', half: true }),
    fld_('date', 'Tarikh (isi tahun sebenar untuk kira umur)', 'date', { req: true }),
    fld_('phone', 'No. telefon (untuk ucapan WhatsApp)', 'phone', { ph: 'cth: 0123456789' }),
    fld_('gift', 'Idea hadiah', 'text', { max: 200, ph: 'cth: Telekung, kasut sukan saiz 8' }),
    fld_('note', 'Catatan', 'text', { max: 300 })
  ],
  derive: function (o, today) {
    if (!o.date) return { dueDate: '', remind: 7, years: '' };
    var y0 = +o.date.substring(0, 4), md = o.date.substring(5), ty = +today.substring(0, 4);
    function on(y) {
      var k = y + '-' + md;
      if (md === '02-29' && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0))) k = y + '-02-28';
      return k;
    }
    var next = on(ty);
    if (next < today) next = on(ty + 1);
    var ny = +next.substring(0, 4);
    return { dueDate: next, remind: o.remind === '' ? 7 : o.remind, years: (y0 >= 1900 && y0 < ny) ? ny - y0 : '' };
  }
};

// ---------- Anak, Tempat dan Jadual minggu (digunakan oleh Sekolah & Tumbesaran) ----------
MODULES_.anak = {
  title: 'Anak', sheet: 'Anak', prefix: 'an_',
  titleOf: function (o) { return '🎂 Hari lahir ' + o.name + (o.years ? ' (' + o.years + ' tahun)' : ''); },
  fields: [
    fld_('name', 'Nama anak', 'text', { req: true, max: 50, ph: 'cth: Nama anak' }),
    fld_('birth', 'Tarikh lahir', 'date', { half: true }),
    fld_('remind', 'Ingatkan hari lahir (hari awal)', 'num', { def: 7, fmt: '0', half: true }),
    fld_('note', 'Catatan', 'text', { max: 300, ph: 'cth: Alahan kacang, saiz baju 6' }),
    fld_('sex', 'Jantina (untuk carta WHO)', 'select', { opts: ['Belum ditetapkan', 'Lelaki', 'Perempuan'], half: true })
  ],
  derive: function (o, today) {
    if (!o.birth) return { dueDate: '', remind: 7, years: '', age: '', ageM: '' };
    var y0 = +o.birth.substring(0, 4), md = o.birth.substring(5), ty = +today.substring(0, 4);
    var on = function (y) { var k = y + '-' + md; if (md === '02-29' && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0))) k = y + '-02-28'; return k; };
    var next = on(ty); if (next < today) next = on(ty + 1);
    var ny = +next.substring(0, 4);
    // Umur semasa (tahun & bulan)
    var b = parseDateKey_(o.birth), t = parseDateKey_(today);
    var months = (t.getFullYear() - b.getFullYear()) * 12 + t.getMonth() - b.getMonth() - (t.getDate() < b.getDate() ? 1 : 0);
    var age = months < 0 ? '' : months < 24 ? months + ' bulan' : Math.floor(months / 12) + ' tahun' + (months % 12 ? ' ' + (months % 12) + ' bulan' : '');
    return { dueDate: next, remind: o.remind === '' ? 7 : o.remind, years: (y0 >= 1900 && y0 < ny) ? ny - y0 : '', age: age, ageM: months };
  }
};

MODULES_.tempat = {
  title: 'Tempat anak', sheet: 'Tempat_Anak', prefix: 'ta_',
  titleOf: function (o) { return o.name; },
  fields: [
    fld_('name', 'Nama tempat', 'text', { req: true, max: 80, ph: 'cth: Tadika Ceria' }),
    fld_('type', 'Jenis', 'select', { opts: TEMPAT_JENIS_, half: true }),
    fld_('children', 'Anak (asing dengan koma)', 'text', { max: 200 }),
    fld_('teacher', 'Nama guru / pengasuh', 'text', { max: 80, half: true }),
    fld_('phone', 'No. telefon', 'phone', { half: true, ph: 'cth: 0123456789' }),
    fld_('drop', 'Waktu hantar', 'time', { half: true }),
    fld_('pick', 'Waktu ambil', 'time', { half: true }),
    fld_('note', 'Catatan', 'text', { max: 300, ph: 'cth: Pintu pagar belakang, bayar tunai' })
  ]
};

MODULES_.jadual = {
  title: 'Jadual minggu', sheet: 'Jadual_Anak', prefix: 'ja_',
  titleOf: function (o) { return o.child + ' (' + o.day + '): ' + o.item; },
  fields: [
    fld_('child', 'Anak', 'text', { req: true, max: 50 }),
    fld_('day', 'Hari', 'select', { opts: DAYS_MY_, half: true }),
    fld_('place', 'Tempat', 'text', { max: 80, half: true }),
    fld_('item', 'Perkara (bawa / buat)', 'text', { req: true, max: 200, ph: 'cth: Baju sukan, botol air' })
  ]
};

// ---------- Selenggara Rumah: peralatan & kerosakan ----------
var RM_AREA_ = ['Seluruh rumah', 'Dapur', 'Ruang tamu', 'Bilik tidur', 'Bilik air', 'Luar rumah', 'Bumbung & siling', 'Lain-lain'];
MODULES_.aset = {
  title: 'Peralatan Rumah', sheet: 'Rumah_Peralatan', prefix: 'as_',
  titleOf: function (o) { return 'Waranti ' + o.name + ' tamat'; },
  fields: [
    fld_('name', 'Nama peralatan', 'text', { req: true, max: 60, ph: 'cth: Aircond bilik utama' }),
    fld_('area', 'Kawasan', 'select', { opts: RM_AREA_, half: true }),
    fld_('brand', 'Jenama / model', 'text', { max: 60, half: true, ph: 'cth: Daikin FTKF25' }),
    fld_('buyDate', 'Tarikh beli', 'date', { half: true }),
    fld_('warranty', 'Waranti tamat', 'date', { half: true }),
    fld_('price', 'Harga beli (RM)', 'num', { fmt: '0.00', half: true }),
    fld_('remind', 'Ingatkan waranti (hari awal)', 'num', { def: 30, fmt: '0', half: true }),
    fld_('note', 'Catatan', 'text', { max: 300, ph: 'cth: No. siri, kedai dibeli' }),
    fld_('photo', 'Gambar', 'text', { hide: true, max: 80 })
  ],
  // Peringatan waranti hanya sebelum tamat
  derive: function (o, today) { return { dueDate: o.warranty && o.warranty >= today ? o.warranty : '', remind: o.remind === '' ? 30 : o.remind }; }
};
MODULES_.rosak = {
  title: 'Kerosakan', sheet: 'Rumah_Kerosakan', prefix: 'ro_',
  titleOf: function (o) { return o.title; },
  fields: [
    fld_('title', 'Apa yang rosak', 'text', { req: true, max: 80, ph: 'cth: Paip sinki dapur bocor' }),
    fld_('area', 'Kawasan', 'select', { opts: RM_AREA_, half: true }),
    fld_('status', 'Status', 'select', { opts: ['Rosak', 'Dalam tindakan', 'Selesai'], half: true }),
    fld_('reported', 'Tarikh dilapor', 'date', { half: true }),
    fld_('doneDate', 'Tarikh selesai', 'date', { half: true }),
    fld_('vendor', 'Tukang / syarikat', 'text', { max: 60, half: true }),
    fld_('vendorPhone', 'Telefon tukang', 'text', { max: 20, half: true }),
    fld_('cost', 'Kos (RM)', 'num', { fmt: '0.00', half: true }),
    fld_('note', 'Butiran', 'text', { max: 300 }),
    fld_('assetId', 'Peralatan', 'text', { hide: true, max: 60 }),
    fld_('photo', 'Gambar', 'text', { hide: true, max: 80 }),
    fld_('receipt', 'Resit', 'text', { hide: true, max: 300 })
  ]
};

// ---------- Senarai Kenderaan (didaftar dahulu sebelum penyelenggaraan) ----------
MODULES_.kereta = {
  title: 'Kenderaan', sheet: 'Kenderaan_Senarai', prefix: 'kr_',
  titleOf: function (o) {
    var what = o.dueWhat ? ' - ' + o.dueWhat : '';
    return o.name + (o.plate ? ' (' + o.plate + ')' : '') + what;
  },
  fields: [
    fld_('name', 'Nama / model', 'text', { req: true, max: 60, ph: 'cth: Myvi, Honda City, Yamaha Y15' }),
    fld_('plate', 'No. plat', 'text', { max: 20, ph: 'cth: PKR 1234', half: true }),
    fld_('type', 'Jenis', 'select', { opts: ['Kereta', 'Motosikal', 'MPV / SUV', 'Lori / Van', 'Lain-lain'], half: true }),
    fld_('owner', 'Pemandu utama', 'select', { opts: ['Suami', 'Isteri', 'Bersama'], half: true }),
    fld_('year', 'Tahun dibuat', 'num', { fmt: '0', half: true }),
    fld_('odometer', 'Odometer semasa (km)', 'num', { fmt: '0' }),
    fld_('roadTax', 'Road tax tamat', 'date', { half: true }),
    fld_('insurance', 'Insurans tamat', 'date', { half: true }),
    fld_('note', 'Catatan', 'text', { max: 300, ph: 'cth: No. casis, saiz tayar 185/55R15' }),
    fld_('remind', 'Ingatkan (hari awal)', 'num', { def: 30, fmt: '0', half: true }),
    fld_('photo', 'Gambar', 'text', { hide: true, max: 80 }),        // ID fail Drive
    fld_('kmDate', 'Tarikh bacaan km', 'date', { hide: true }),
    fld_('kmLog', 'Log km', 'text', { hide: true, max: 400 })        // "yyyy-MM-dd:km;..." (8 terakhir)
  ],
  derive: function (o, today) {
    // Peringatan: road tax / insurans yang paling hampir tamat
    var c = [];
    if (o.roadTax) c.push([o.roadTax, 'Road tax']);
    if (o.insurance) c.push([o.insurance, 'Insurans']);
    c.sort(function (a, b) { return a[0] < b[0] ? -1 : 1; });
    return { dueDate: c.length ? c[0][0] : '', dueWhat: c.length ? c[0][1] : '', remind: o.remind === '' ? 30 : o.remind, rate: kmRate_(o.kmLog) };
  }
};

// ---------- KEWANGAN: akaun, kategori, jadual gaji, sumber pendapatan, hutang, rancangan ----------
MODULES_.akaun = {
  title: 'Akaun', sheet: 'Akaun', prefix: 'ak_',
  titleOf: function (o) { return o.name + ' (' + o.owner + ')'; },
  fields: [
    fld_('name', 'Nama akaun', 'text', { req: true, max: 40, ph: 'cth: Maybank, TNG eWallet, Tunai' }),
    fld_('owner', 'Pemilik', 'select', { opts: ['Suami', 'Isteri'], half: true }),
    fld_('kind', 'Jenis', 'select', { opts: ['Bank', 'E-wallet', 'Tunai', 'Kad kredit', 'Simpanan'], half: true }),   // Simpanan: ASB, Tabung Haji (tidak dikira dalam Baki saya)
    fld_('opening', 'Baki pembukaan (RM)', 'num', { fmt: '0.00', neg: true, ph: 'Kad kredit: hutang sebagai nombor negatif' }),
    fld_('openingDate', 'Baki pada tarikh', 'date', { half: true }),
    fld_('isDefault', 'Akaun lalai saya', 'select', { opts: ['Tidak', 'Ya'], half: true }),
    fld_('note', 'Catatan', 'text', { max: 200 }),
    fld_('limit', 'Had kredit (RM, kad kredit sahaja)', 'num', { fmt: '0.00', half: true }),
    fld_('stmtDay', 'Hari penyata (1–28, kad kredit)', 'num', { fmt: '0', half: true }),
    fld_('dueDay', 'Hari akhir bayar (1–28, kad kredit)', 'num', { fmt: '0', half: true }),
    fld_('lastCheck', 'Baki disemak', 'date', { hide: true })
  ]
};

MODULES_.kategori = {
  title: 'Kategori', sheet: 'Kategori', prefix: 'kt_', uniqueKey: 'name',
  titleOf: function (o) { return o.icon + ' ' + o.name; },
  fields: [
    fld_('name', 'Nama kategori', 'text', { req: true, max: 40 }),
    fld_('icon', 'Ikon (emoji)', 'text', { max: 8, half: true, ph: '🛒' }),
    fld_('kind', 'Jenis', 'select', { opts: ['Perbelanjaan', 'Pendapatan'], half: true }),
    fld_('order', 'Susunan', 'num', { fmt: '0', half: true }),
    fld_('commit', 'Komitmen (dikhaskan)', 'select', { opts: ['Tidak', 'Ya'], half: true })
  ]
};

MODULES_.jadualGaji = {
  title: 'Jadual Gaji', sheet: 'Jadual_Gaji', prefix: 'jg_', uniqueKey: 'date',
  titleOf: function (o) { return 'Gaji ' + o.date; },
  fields: [
    fld_('date', 'Tarikh gaji', 'date', { req: true }),
    fld_('note', 'Catatan', 'text', { max: 100 })
  ]
};

MODULES_.sumberGaji = {
  title: 'Sumber Pendapatan', sheet: 'Sumber_Pendapatan', prefix: 'sg_',
  titleOf: function (o) { return o.title + ' (' + o.who + ')'; },
  fields: [
    fld_('title', 'Nama', 'text', { req: true, max: 40, ph: 'cth: Gaji bersih' }),
    fld_('who', 'Milik', 'select', { opts: ['Suami', 'Isteri'], half: true }),
    fld_('amount', 'Jumlah setiap gaji (RM)', 'num', { req: true, fmt: '0.00', half: true }),
    fld_('account', 'Masuk ke akaun', 'acct', { max: 60 }),
    fld_('active', 'Rekod automatik pada tarikh gaji', 'select', { opts: ['Ya', 'Tidak'] }),
    fld_('since', 'Mula dari tarikh', 'date', { hide: true })
  ]
};

// Gaji bulan semasa turut direkod (mula dari tarikh gaji terakhir), bukan hanya gaji akan datang
MODULES_.sumberGaji.beforeSave = function (v) {
  if (!v.since) { try { v.since = budgetPeriod_(todayKey_(), payDates_()).start; } catch (e) { v.since = todayKey_(); } }
};

MODULES_.hutang = {
  title: 'Hutang & Ansuran', sheet: 'Hutang', prefix: 'ht_',
  titleOf: function (o) { return (/ansuran/i.test(o.title) ? '' : 'Ansuran ') + o.title + (o.monthly !== '' ? ' (RM ' + Number(o.monthly).toFixed(2) + ')' : ''); },
  fields: [
    fld_('title', 'Nama hutang', 'text', { req: true, max: 60, ph: 'cth: Pinjaman Myvi, PTPTN, SPayLater' }),
    fld_('kind', 'Jenis', 'select', { opts: ['Pinjaman Kereta', 'Pinjaman Rumah', 'Pinjaman Peribadi', 'PTPTN', 'SPayLater', 'Atome', 'Kad Kredit', 'Lain-lain'] }),
    fld_('monthly', 'Ansuran bulanan (RM)', 'num', { req: true, fmt: '0.00', half: true }),
    fld_('balance', 'Baki hutang (RM)', 'num', { fmt: '0.00', half: true }),
    fld_('endDate', 'Tarikh tamat', 'date', { half: true }),
    fld_('pocket', 'Dari poket', 'select', { opts: ['Bersama', 'Suami', 'Isteri'], hide: true }),
    fld_('lastPaid', 'Bayaran terakhir', 'date', { hide: true }),
    fld_('note', 'Catatan', 'text', { max: 200 }),
    fld_('payDay', 'Hari bayaran setiap bulan (1-31)', 'num', { fmt: '0', half: true, ph: 'cth: 7' }),
    fld_('remind', 'Ingatkan (hari awal)', 'num', { def: 3, fmt: '0', half: true })
  ],
  // Tarikh bayaran seterusnya: hari bayaran bulan ini, atau bulan depan jika bulan ini sudah dibayar
  derive: function (o, today) {
    var day = Number(o.payDay);
    if (!(day >= 1 && day <= 31) || (o.balance !== '' && Number(o.balance) <= 0) || (o.endDate && o.endDate < today)) return { dueDate: '', remind: 3 };
    var base = today.substring(0, 7) + '-01';
    if (o.lastPaid && o.lastPaid.substring(0, 7) >= today.substring(0, 7)) base = addMonths_(base, 1);
    var due = base.substring(0, 8) + ('0' + Math.min(day, lastDayOf_(base))).slice(-2);
    return { dueDate: due, remind: o.remind === '' ? 3 : o.remind };
  }
};

// Rancangan Bersama dibuang (Q6): sheet lama Rancangan_Bajet dikekalkan sebagai arkib.


// Belanja: "Oleh" & akaun lalai diisi daripada log masuk jika kosong
MODULES_.belanja.beforeSave = function (v) {
  if (v.type !== 'Pelarasan' && Number(v.amount) < 0) throw new Error('Jumlah tidak boleh negatif.');
  if (v.type === 'Pelarasan') v.category = 'Pelarasan';
  BJ_DIRTY_ = true;   // semak had kategori selepas penulisan
  if (!v.who && CURRENT_WHO_) v.who = CURRENT_WHO_;
  if (!v.account && v.type !== 'Pindahan' && v.who) v.account = defaultAccount_(v.who);
  cukaiKemas_(v);
};

var DUE_MODULES_ = ['tugasan', 'penting', 'bil', 'hutang', 'sekolah', 'kenderaan', 'rumah', 'dokumen', 'keluarga', 'kereta', 'anak', 'aset'];

// ==========================================
// PEMBANTU TARIKH
// ==========================================

// Tarikh tempatan -> 'yyyy-MM-dd' tanpa memanggil Utilities (dipanggil beribu kali dalam gelung)
function kunciTarikh_(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function addDays_(key, n) {
  var d = parseDateKey_(key);
  return kunciTarikh_(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
}
function addMonths_(key, n) {
  var d = parseDateKey_(key);
  var y = d.getFullYear(), m = d.getMonth() + Number(n);
  var last = new Date(y, m + 1, 0).getDate();
  return fmt_(new Date(y, m, Math.min(d.getDate(), last)), 'yyyy-MM-dd');
}
function lastDayOf_(key) { var d = parseDateKey_(key); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); }

// anchor = hari asal dalam bulan (1-31). Bulanan/Tahunan dikira dengan hari asal supaya
// 31 Jan -> 28 Feb -> 31 Mac (bukan 28 Mac seterusnya).
function addCycle_(key, cycle, anchor) {
  if (cycle === 'Harian') return addDays_(key, 1);
  if (cycle === 'Mingguan') return addDays_(key, 7);
  var next = addMonths_(key, ({ 'Tahunan': 12, 'Setiap 2 bulan': 2, 'Setiap 3 bulan': 3, 'Setiap 6 bulan': 6 })[cycle] || 1);
  var a = Number(anchor);
  if (a >= 1 && a <= 31) next = next.substring(0, 8) + ('0' + Math.min(a, lastDayOf_(next))).slice(-2);
  return next;
}

// Tetapkan hari asal: kekalkan jika masih sepadan dengan tarikh (kes hujung bulan), jika tidak ambil hari tarikh baharu.
function fixAnchor_(o, field) {
  var due = o[field];
  if (!due) { o.anchor = ''; return; }
  var day = Number(due.substring(8, 10)), a = Number(o.anchor);
  if (!(a >= 1 && a <= 31) || Math.min(a, lastDayOf_(due)) !== day) o.anchor = day;
}
function diffDays_(a, b) { return Math.round((parseDateKey_(b) - parseDateKey_(a)) / 86400000); }

// ==========================================
// ENJIN MODUL GENERIK
// ==========================================

function modCfg_(key) {
  var m = MODULES_[key];
  if (!m) throw new Error('Modul tidak dikenali.');
  if (!m.cfg) {
    var cfg = { name: m.sheet, headers: ['ID'], numeric: [], dateCols: [], prefix: m.prefix, numFmt: {} };
    m.fields.forEach(function (f, i) {
      var col = i + 2;
      cfg.headers.push(f.l);
      if (f.t === 'num') { cfg.numeric.push(col); cfg.numFmt[col] = f.fmt || '0'; }
      if (f.t === 'date') cfg.dateCols.push(col);
    });
    m.cfg = cfg;
  }
  return m.cfg;
}

function normTime_(v, zone) {
  if (v instanceof Date) return Utilities.formatDate(v, zone, 'HH:mm');
  var m = String(v == null ? '' : v).match(/^(\d{1,2}):(\d{2})/);
  return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : '';
}

function cleanField_(f, v) {
  var s;
  switch (f.t) {
    case 'text':
      return str_(v, f.max || 200);
    case 'long':
      return String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().substring(0, f.max || 3000);
    case 'cat':
      return str_(v, 40) || 'Lain-lain';
    case 'num':
      if (v === '' || v == null) return '';
      s = Number(v);
      if (!isFinite(s)) throw new Error(f.l + ' mesti nombor.');
      if (s < 0 && !f.neg) throw new Error(f.l + ' tidak boleh negatif.');
      return Math.round(s * 100) / 100;
    case 'date':
      if (!v) return '';
      s = normDate_(v, tz_());
      parseDateKey_(s);
      return s;
    case 'time':
      s = normTime_(v, tz_());
      return s;
    case 'select':
      if ((v === '' || v == null) && f.blank) return '';
      return f.opts.indexOf(v) > -1 ? v : f.opts[0];
    case 'url':
      return cleanUrl_(v);
    case 'phone':
      return String(v == null ? '' : v).replace(/[^0-9+]/g, '').substring(0, 20);
  }
  return str_(v, 200);
}

function modRows_(key) {
  var m = MODULES_[key], cfg = modCfg_(key);
  var zone = ssTz_(), today = todayKey_();
  return readRows_(cfg).map(function (r) {
    var o = { id: String(r[0]) };
    m.fields.forEach(function (f, i) {
      var v = r[i + 1];
      if (f.t === 'date') o[f.k] = normDate_(v, zone);
      else if (f.t === 'num') o[f.k] = (v === '' || v == null || isNaN(Number(v))) ? '' : Number(v);
      else if (f.t === 'time') o[f.k] = normTime_(v, zone);
      else o[f.k] = String(v == null ? '' : v);
    });
    if (m.derive) {
      var d = m.derive(o, today);
      for (var k in d) o[k] = d[k];
    }
    return o;
  });
}

function modFindObj_(key, id) {
  var rows = modRows_(key);
  for (var i = 0; i < rows.length; i++) if (rows[i].id === String(id)) return rows[i];
  return null;
}

function modValues_(key, obj) {
  var m = MODULES_[key], vals = {};
  m.fields.forEach(function (f) { vals[f.k] = cleanField_(f, obj[f.k]); });
  m.fields.forEach(function (f) {
    if (f.req && vals[f.k] === '') throw new Error(f.l + ' diperlukan.');
  });
  return vals;
}

function modInsert_(key, obj) {
  var m = MODULES_[key], vals = modValues_(key, obj);
  if (m.beforeSave) m.beforeSave(vals);
  var id = newId_(m.prefix);
  appendRow_(modCfg_(key), [id].concat(m.fields.map(function (f) { return vals[f.k]; })));
  return id;
}

function modWriteObj_(key, row, obj) {
  var m = MODULES_[key], cfg = modCfg_(key), vals = modValues_(key, obj);
  writeRow_(getSheet_(cfg), row, [obj.id].concat(m.fields.map(function (f) { return vals[f.k]; })), cfg);
}

function getSchema() {
  return api_(function () {
    var out = {};
    Object.keys(MODULES_).forEach(function (k) { out[k] = { title: MODULES_[k].title, fields: MODULES_[k].fields }; });
    return { success: true, schema: out, expCats: EXP_CATS_, cukai: CUKAI_KAT_ };
  });
}

// Model akaun (gaya Money Lover): kedua-dua pengguna boleh melihat semua transaksi
function visibleTxn_(t) { return true; }

function modList(key, opts) {
  return api_(function () {
    if (!MODULES_[key]) throw new Error('Modul tidak dikenali.');
    var rows = modRows_(key);
    if (key === 'belanja') rows = rows.filter(visibleTxn_);   // B9: butiran poket pasangan tidak dipaparkan
    if (opts && opts.from) rows = rows.filter(function (o) { return o.date >= opts.from && (!opts.to || o.date <= opts.to); });
    if (opts && opts.field && opts.prefix) {
      rows = rows.filter(function (o) { return String(o[opts.field]).indexOf(opts.prefix) === 0; });
    }
    return { success: true, rows: rows };
  });
}

function modSave(key, rec) {
  return write_(function () {
    rec = rec || {};
    var m = MODULES_[key], cfg = modCfg_(key);
    if (rec.id && rec._asal) rec = gabungAsal_(key, modFindObj_(key, rec.id), rec);
    var vals = modValues_(key, rec);
    if (m.beforeSave) m.beforeSave(vals);
    var sh = getSheet_(cfg);
    var id = rec.id ? String(rec.id) : '';
    var row = id ? findRow_(sh, id) : 0;
    if (id && !row) throw new Error('Rekod tidak dijumpai.');
    if (m.uniqueKey) {
      var idx = -1;
      m.fields.forEach(function (f, i) { if (f.k === m.uniqueKey) idx = i + 2; });
      var last = sh.getLastRow();
      if (idx > 0 && last > 1) {
        var col = sh.getRange(2, idx, last - 1, 1).getValues();
        for (var i = 0; i < col.length; i++) {
          if (String(col[i][0]) !== String(vals[m.uniqueKey])) continue;
          if (!id) { row = i + 2; id = String(sh.getRange(row, 1).getValue()); break; }   // tambah baharu = kemas kini sedia ada
          if (i + 2 !== row) throw new Error('Rekod untuk "' + vals[m.uniqueKey] + '" sudah wujud. Sila edit rekod tersebut.');
        }
      }
    }
    var values = [id || newId_(m.prefix)].concat(m.fields.map(function (f) { return vals[f.k]; }));
    if (row) writeRow_(sh, row, values, cfg); else appendRow_(cfg, values);
    if (key === 'tugasan' && !row && !tgsOfis_(vals)) tgFeed_('taskAdd', vals.title + (vals.owner && vals.owner !== CURRENT_WHO_ ? ' (untuk ' + vals.owner + ')' : ''));
    return { success: true, id: values[0] };
  });
}

// Rekod automatik (gaji, berulang) yang sengaja dipadam: rujukannya disimpan supaya tidak dicipta semula.
var PADAM_CFG_ = { name: 'Auto_Dipadam', headers: ['Rujukan', 'Dipadam_Pada', 'Oleh'], numeric: [], dateCols: [] };
var AUTO_REF_RE_ = /^(GAJI|ULANG):/;
function autoDipadam_() {
  var m = {};
  readRows_(PADAM_CFG_).forEach(function (r) { m[String(r[0])] = true; });
  return m;
}
function modDelete(key, id) {
  return write_(function () {
    if (key === 'belanja') {
      var t = modFindObj_('belanja', id);
      if (t && AUTO_REF_RE_.test(t.ref || '') && !autoDipadam_()[t.ref]) appendRow_(PADAM_CFG_, [t.ref, fmt_(new Date(), 'yyyy-MM-dd HH:mm'), CURRENT_WHO_ || '']);
    }
    if (key === 'tugasan') { try { var o = modFindObj_(key, id); if (o && o.title && !tgsOfis_(o)) tgFeed_('taskDel', o.title); } catch (e) {} }
    return buangRekod_(modCfg_(key), id);
  });
}

// Tanda siap/buka semula. Tugasan berulang: tarikh akhir dimajukan secara automatik.
function modDone(key, id, done, date) {
  return write_(function () {
    var m = MODULES_[key];
    if (!m || !m.statusField) throw new Error('Modul tidak menyokong status siap.');
    var dkey = date ? normDate_(date, tz_()) : todayKey_();
    parseDateKey_(dkey);
    var sh = getSheet_(modCfg_(key)), row = findRow_(sh, id);
    if (!row) throw new Error('Rekod tidak dijumpai.');
    var o = modFindObj_(key, id);
    if (key === 'tugasan') {
      if (done) tgsMaju_(o, dkey, false);
      else { o.status = 'pending'; o.lastDone = ''; o.doneBy = ''; }
    } else {
      o.status = done ? 'completed' : 'pending';
    }
    modWriteObj_(key, row, o);
    if (key === 'tugasan' && done && !tgsOfis_(o)) tgFeed_('taskDone', o.title + (o.doneBy ? ' (' + o.doneBy + ')' : ''));
    return { success: true, due: o.due || '', turn: o.turn || '' };
  });
}

// due0: tarikh akhir yang dilihat pengguna semasa borang dibuka. Jika sudah berubah, bayaran itu telah direkod.
function billPaid(id, date, who, amount, account, due0) {
  return write_(function () {
    var dkey = date ? normDate_(date, tz_()) : todayKey_();
    parseDateKey_(dkey);
    var sh = getSheet_(modCfg_('bil')), row = findRow_(sh, id);
    if (!row) throw new Error('Bil tidak dijumpai.');
    var o = modFindObj_('bil', id);
    if (due0 != null && String(due0) !== String(o.due || '')) throw new Error('Bayaran bil ini sudah direkod atau bil telah dikemas kini. Semak tarikh akhir terkini dahulu.');
    var amt = amount === '' || amount == null ? Number(o.amount) || 0 : Number(amount);
    if (!isFinite(amt) || amt < 0) throw new Error('Jumlah tidak sah.');
    who = PIN_WHO_.indexOf(who) > -1 ? who : CURRENT_WHO_;
    var tid = modInsert_('belanja', { date: dkey, category: o.category || 'Bil', amount: amt, note: o.title, who: who,
                            type: 'Perbelanjaan', pocket: 'Bersama', account: account || o.autoAccount || defaultAccount_(who),
                            ref: 'BIL:' + o.id + ':' + (o.due || dkey) });
    if (o.due) fixAnchor_(o, 'due');
    o.due = addCycle_(o.due || dkey, o.cycle, o.anchor);
    modWriteObj_('bil', row, o);
    return { success: true, next: o.due, id: tid };
  });
}

// ---------- TABUNG & SASARAN (dalam Bajet) ----------
// Terkumpul = "Terkumpul sebelum ini" + pindahan masuk yang ditag (TABUNG:id:+) - pengeluaran (TABUNG:id:-)
function tabungState_(per, txns) {
  txns = txns || modRows_('belanja');
  var today = todayKey_(), mv = {};
  txns.forEach(function (t) {
    var m = /^TABUNG:([^:]+):([+-])/.exec(t.ref || '');
    if (!m) return;
    (mv[m[1]] = mv[m[1]] || []).push({ id: t.id, date: t.date, amount: Number(t.amount) || 0, dir: m[2], type: txType_(t), note: t.note, category: t.category, who: t.who });
  });
  return modRows_('tabung').map(function (o) {
    var moves = (mv[o.id] || []).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var inn = 0, out = 0, inPer = 0;
    moves.forEach(function (x) {
      if (x.dir === '+') { inn += x.amount; if (per && x.date >= per.start && x.date <= per.end) inPer += x.amount; }
      else out += x.amount;
    });
    var total = r2_((Number(o.saved) || 0) + inn - out), target = Number(o.target) || 0;
    var res = { id: o.id, title: o.title, target: target, total: total, monthly: Number(o.monthly) || 0, targetDate: o.targetDate || '',
                owner: o.owner || o.pocket || 'Bersama', account: o.account || '', note: o.note || '', inPeriod: r2_(inPer),
                reached: target > 0 && total >= target, moves: moves.slice(0, 8), rec: o };
    // Q3: cadangan sahaja - jumlah bulanan yang perlu untuk capai tarikh sasaran
    if (target > total && o.targetDate && o.targetDate > today) {
      var a = parseDateKey_(today), b = parseDateKey_(o.targetDate);
      var months = Math.max(1, (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth());
      res.monthsLeft = months;
      res.needMonthly = Math.ceil((target - total) / months * 100) / 100;
      res.onTrack = res.monthly > 0 && res.monthly * months + total >= target;
    } else if (target > total && o.targetDate && o.targetDate <= today) {
      res.overdue = true;
    }
    return res;
  });
}

function tabungData() {
  return api_(function () {
    var per = budgetPeriod_(todayKey_(), payDates_());
    return { success: true, period: per, goals: tabungState_(per) };
  });
}

// Simpan: pindahan dari akaun pengguna ke akaun simpanan tabung (baki Bajet kekal tepat)
function tabungSimpan(id, p) {
  return write_(function () {
    p = p || {};
    var o = modFindObj_('tabung', id);
    if (!o) throw new Error('Tabung tidak dijumpai.');
    if (!o.account) throw new Error('Pilih "Akaun simpanan" untuk tabung ini dahulu (edit tabung).');
    var amt = Number(p.amount);
    if (!(amt > 0)) throw new Error('Jumlah tidak sah.');
    var from = p.from || defaultAccount_(CURRENT_WHO_);
    if (!from) throw new Error('Pilih akaun asal.');
    if (from === o.account) throw new Error('Akaun asal sama dengan akaun simpanan. Pilih akaun lain.');
    var dkey = p.date ? normDate_(p.date, tz_()) : todayKey_();
    var id2 = modInsert_('belanja', { date: dkey, amount: amt, category: 'Pindahan', note: 'Simpan: ' + o.title, who: CURRENT_WHO_, type: 'Pindahan',
                                      pocket: 'Bersama', account: from, toAccount: o.account, ref: 'TABUNG:' + o.id + ':+:' + dkey });
    return { success: true, id: id2 };
  });
}

// Keluarkan: pindah balik ke akaun, atau terus dibelanjakan (kategori dipilih)
function tabungKeluar(id, p) {
  return write_(function () {
    p = p || {};
    var o = modFindObj_('tabung', id);
    if (!o) throw new Error('Tabung tidak dijumpai.');
    var amt = Number(p.amount);
    if (!(amt > 0)) throw new Error('Jumlah tidak sah.');
    var dkey = p.date ? normDate_(p.date, tz_()) : todayKey_(), ref = 'TABUNG:' + o.id + ':-:' + dkey;
    if (p.mode === 'belanja') {
      modInsert_('belanja', { date: dkey, amount: amt, category: p.category || 'Lain-lain', note: (p.note || o.title) + ' (dari tabung)', who: CURRENT_WHO_,
                              type: 'Perbelanjaan', pocket: 'Bersama', account: o.account || p.to || defaultAccount_(CURRENT_WHO_), ref: ref });
    } else {
      if (!o.account) throw new Error('Tabung ini tiada akaun simpanan. Pilih "Dibelanjakan" atau tetapkan akaun simpanan dahulu.');
      var to = p.to || defaultAccount_(CURRENT_WHO_);
      if (!to || to === o.account) throw new Error('Pilih akaun destinasi yang berbeza daripada akaun simpanan.');
      modInsert_('belanja', { date: dkey, amount: amt, category: 'Pindahan', note: 'Keluar: ' + o.title, who: CURRENT_WHO_, type: 'Pindahan',
                              pocket: 'Bersama', account: o.account, toAccount: to, ref: ref });
    }
    return { success: true };
  });
}

// Serasi dengan versi lama
function goalAdd(id, amount) { return tabungSimpan(id, { amount: amount }); }

// ==========================================
// KENDERAAN
// ==========================================
var KR_INFO_ = null;
function kmFmt_(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function kmLogParse_(s) {
  return String(s || '').split(';').map(function (x) { var p = x.split(':'); return { d: p[0], km: Number(p[1]) }; })
    .filter(function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(x.d) && isFinite(x.km) && x.km >= 0; })
    .sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
}
// Purata km sehari daripada bacaan pertama dan terakhir (sekurang-kurangnya 7 hari)
function kmRate_(s) {
  var l = kmLogParse_(s);
  if (l.length < 2) return '';
  var a = l[0], b = l[l.length - 1], days = diffDays_(a.d, b.d);
  if (days < 7 || b.km <= a.km) return '';
  return Math.round((b.km - a.km) / days * 10) / 10;
}
function krInfo_() {
  if (KR_INFO_) return KR_INFO_;
  KR_INFO_ = {};
  var cfg = modCfg_('kereta'), f = MODULES_.kereta.fields, zone = ssTz_();
  var ix = function (k) { for (var i = 0; i < f.length; i++) if (f[i].k === k) return i + 1; return -1; };
  var io = ix('odometer'), id = ix('kmDate'), il = ix('kmLog');
  readRows_(cfg).forEach(function (r) {
    var odo = r[io] === '' || r[io] == null || isNaN(Number(r[io])) ? '' : Number(r[io]);
    KR_INFO_[String(r[0])] = { odometer: odo, kmDate: normDate_(r[id], zone), rate: kmRate_(r[il]) };
  });
  return KR_INFO_;
}
function krSetKm_(id, km, dkey) {
  var sh = getSheet_(modCfg_('kereta')), row = findRow_(sh, id);
  if (!row) throw new Error('Kenderaan tidak dijumpai.');
  km = Math.round(Number(km));
  if (!isFinite(km) || km < 0 || km > 3000000) throw new Error('Bacaan odometer tidak sah.');
  var o = modFindObj_('kereta', id), log = kmLogParse_(o.kmLog).filter(function (x) { return x.d !== dkey; });
  log.push({ d: dkey, km: km });
  log.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
  // Bacaan lebih rendah daripada sebelumnya (meter ditukar/salah taip): mulakan log baharu
  log = log.filter(function (x) { return x.d >= dkey || x.km <= km; });
  o.odometer = km; o.kmDate = dkey;
  o.kmLog = log.slice(-8).map(function (x) { return x.d + ':' + x.km; }).join(';');
  modWriteObj_('kereta', row, o);
  KR_INFO_ = null;
  return o;
}

// Q3: rekod lama "Road Tax"/"Insurans" -> tarikh tamat pada kenderaan, rekod asal ke sheet arkib
function kdMigrate_() {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('KENDERAAN_V2')) return;
  withLock_(20000, function () {
    if (P.getProperty('KENDERAAN_V2')) return;
    var cfg = modCfg_('kenderaan'), sh = getSheet_(cfg), moved = 0;
    var old = modRows_('kenderaan').filter(function (o) { return o.service === 'Road Tax' || o.service === 'Insurans'; });
    if (old.length) {
      var arc = getSheet_({ name: 'Kenderaan_Arkib', headers: cfg.headers, numeric: [], dateCols: [], numFmt: {} });
      old.forEach(function (o) {
        var exp = o.nextDate || (o.lastDate ? addMonths_(o.lastDate, 12) : '');
        var fld = o.service === 'Road Tax' ? 'roadTax' : 'insurance';
        if (exp && o.vehicleId) {
          var vrow = findRow_(getSheet_(modCfg_('kereta')), o.vehicleId), v = vrow ? modFindObj_('kereta', o.vehicleId) : null;
          if (v && (!v[fld] || v[fld] < exp)) { v[fld] = exp; modWriteObj_('kereta', vrow, v); }
        }
        var row = findRow_(sh, o.id);
        if (!row) return;
        arc.appendRow(sh.getRange(row, 1, 1, cfg.headers.length).getValues()[0]);
        sh.deleteRow(row);
        moved++;
      });
    }
    P.setProperty('KENDERAAN_V2', String(moved));
  });
}

function kenderaanData() {
  return api_(function () {
    kdMigrate_();
    var today = todayKey_(), mo = today.substring(0, 7), yr = today.substring(0, 4);
    var cars = modRows_('kereta'), recs = modRows_('kenderaan');
    var tx = modRows_('belanja').filter(function (t) { return t.vehicleId && t.type !== 'Pendapatan' && t.type !== 'Pindahan'; });
    var unlinked = 0;
    modRows_('belanja').forEach(function (t) {
      if (t.category === 'Kenderaan' && !t.vehicleId && String(t.date).substring(0, 4) === yr && t.type !== 'Pendapatan') unlinked = r2_(unlinked + (Number(t.amount) || 0));
    });
    cars.forEach(function (c) {
      var mine = tx.filter(function (t) { return t.vehicleId === c.id; });
      c.costMonth = r2_(mine.filter(function (t) { return String(t.date).substring(0, 7) === mo; }).reduce(function (a, t) { return a + (Number(t.amount) || 0); }, 0));
      c.costYear = r2_(mine.filter(function (t) { return String(t.date).substring(0, 4) === yr; }).reduce(function (a, t) { return a + (Number(t.amount) || 0); }, 0));
      c.hist = mine.sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 12)
        .map(function (t) { return { date: t.date, amount: t.amount, note: t.note, who: t.who, receipt: t.receipt }; });
      c.hasPhoto = !!c.photo;
    });
    return { success: true, today: today, cars: cars, recs: recs, unlinked: unlinked };
  });
}

function keretaKm(id, km, date) {
  return write_(function () {
    var dkey = date ? normDate_(date, tz_()) : todayKey_();
    parseDateKey_(dkey);
    var o = krSetKm_(id, km, dkey);
    return { success: true, odometer: o.odometer, rate: kmRate_(o.kmLog) };
  });
}

// Calon bacaan odometer daripada teks OCR. Nombor perpuluhan (trip meter) dan masa diabaikan.
function kmCandidates_(text, odo) {
  var seen = {}, out = [];
  String(text || '').replace(/\d{1,2}:\d{2}/g, ' ').replace(/\d+[.,]\d(?!\d)/g, ' ').replace(/(\d)[ ,.](?=\d{3}(?!\d))/g, '$1')
    .replace(/\d{3,7}/g, function (n) { var v = Number(n); if (!seen[v] && v >= 100) { seen[v] = 1; out.push(v); } return n; });
  odo = odo === '' || odo == null ? null : Number(odo);
  if (odo != null && isFinite(odo)) {
    var near = out.filter(function (v) { return v >= odo * 0.98 && v <= odo + 60000; }).sort(function (a, b) { return a - b; });
    if (near.length) return near.slice(0, 4);
  }
  return out.sort(function (a, b) { return String(b).length - String(a).length || b - a; }).slice(0, 4);
}
function keretaKmScan(id, b64, mime) {
  return api_(function () {
    var s = String(b64 || '');
    if (!s || s.length > 8000000) throw new Error('Gambar tidak sah atau terlalu besar.');
    var car = modFindObj_('kereta', id);
    if (!car) throw new Error('Kenderaan tidak dijumpai.');
    var text = ocrImage_(s, mime || 'image/jpeg');
    return { success: true, candidates: kmCandidates_(text, car.odometer), text: String(text).substring(0, 200) };
  });
}

// Q2: perbaharui road tax / insurans -> belanja kategori Kenderaan + tarikh tamat baharu
function keretaPerbaharui(id, p) {
  return write_(function () {
    p = p || {};
    var fld = p.what === 'insurance' ? 'insurance' : 'roadTax', label = fld === 'insurance' ? 'Insurans' : 'Road tax';
    var sh = getSheet_(modCfg_('kereta')), row = findRow_(sh, id);
    if (!row) throw new Error('Kenderaan tidak dijumpai.');
    var o = modFindObj_('kereta', id);
    var dkey = p.date ? normDate_(p.date, tz_()) : todayKey_(); parseDateKey_(dkey);
    var until = normDate_(p.until, tz_()); parseDateKey_(until);
    if (o[fld] && until <= o[fld]) throw new Error('Tarikh tamat baharu mesti selepas ' + o[fld] + '.');
    var cost = Number(p.cost) || 0;
    if (cost > 0) {
      modInsert_('belanja', { date: dkey, amount: r2_(cost), category: 'Kenderaan', note: label + ' ' + o.name + (o.plate ? ' (' + o.plate + ')' : ''),
        type: 'Perbelanjaan', pocket: 'Bersama', who: CURRENT_WHO_, account: p.account || defaultAccount_(CURRENT_WHO_),
        receipt: str_(p.receipt, 300), vehicleId: id, ref: 'KERETA:' + id + ':' + fld + ':' + until });
    }
    o[fld] = until;
    modWriteObj_('kereta', row, o);
    return { success: true };
  });
}

function keretaFolder_() {
  var id = prop_('KERETA_FOLDER_ID'), folder = null;
  if (id) { try { folder = DriveApp.getFolderById(id); if (folder.isTrashed()) folder = null; } catch (e) { folder = null; } }
  if (!folder) {
    folder = DriveApp.createFolder('Hub Rumah Tangga - Kenderaan');
    PropertiesService.getScriptProperties().setProperty('KERETA_FOLDER_ID', folder.getId());
  }
  return folder;
}
// Gambar kenderaan (sudah dikecilkan dalam pelayar). Disimpan persendirian dalam Drive.
function keretaFoto(id, b64) {
  return write_(function () {
    var s = String(b64 || '');
    if (!s || s.length > 1500000) throw new Error('Gambar tidak sah atau terlalu besar.');
    var sh = getSheet_(modCfg_('kereta')), row = findRow_(sh, id);
    if (!row) throw new Error('Kenderaan tidak dijumpai.');
    var o = modFindObj_('kereta', id);
    var f = keretaFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(s), 'image/jpeg', (o.name + ' ' + o.plate).trim() + '.jpg'));
    if (o.photo) { try { DriveApp.getFileById(o.photo).setTrashed(true); } catch (e) {} }
    o.photo = f.getId();
    modWriteObj_('kereta', row, o);
    return { success: true };
  });
}
function keretaFotoGet(ids) {
  return api_(function () {
    var want = {}, out = {};
    (ids || []).forEach(function (x) { want[String(x)] = 1; });
    modRows_('kereta').forEach(function (c) {
      if (!want[c.id] || !c.photo) return;
      try { out[c.id] = 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(c.photo).getBlob().getBytes()); } catch (e) {}
    });
    return { success: true, photos: out };
  });
}

// Q5: jadual asas yang dipilih semasa mendaftar kenderaan
function kenderaanTemplat(id, p) {
  return write_(function () {
    p = p || {};
    var car = modFindObj_('kereta', id);
    if (!car) throw new Error('Kenderaan tidak dijumpai.');
    var last = p.lastDate ? normDate_(p.lastDate, tz_()) : todayKey_(); parseDateKey_(last);
    var km = p.lastKm === '' || p.lastKm == null ? (car.odometer === '' ? '' : car.odometer) : Math.round(Number(p.lastKm));
    var have = {}, n = 0, opts = MODULES_.kenderaan.fields[1].opts;
    modRows_('kenderaan').forEach(function (r) { if (r.vehicleId === id) have[r.service] = 1; });
    (p.items || []).forEach(function (it) {
      if (opts.indexOf(it.service) < 0 || have[it.service]) return;
      var m = Number(it.everyMonths) || '', k = Number(it.everyKm) || '';
      if (!m && !k) return;
      modInsert_('kenderaan', { vehicle: car.name + (car.plate ? ' ' + car.plate : ''), service: it.service, lastDate: last, lastKm: isFinite(km) ? km : '',
        everyMonths: m, everyKm: k, cost: '', note: str_(it.note, 100), vehicleId: id, remind: 30 });
      have[it.service] = 1; n++;
    });
    return { success: true, added: n };
  });
}

// ==========================================
// RUMAH: DIARI RUMAH PERTAMA (pembelian) — modul Rumah bersama Selenggara
// ==========================================
// Satu baris setiap rumah; butiran penuh disimpan sebagai JSON (gambar dalam Drive, hanya ID disimpan).
var RD_CFG_ = { name: 'RumahDiari', headers: ['ID', 'Nama', 'Jenis', 'Harga', 'Nilai pasaran', 'Tarikh viewing', 'Tunai masuk', 'Ansuran', 'DSR %', 'Semakan %', 'Skor', 'Data (JSON)', 'Dikemas kini'],
                numeric: [4, 5, 7, 8, 9, 10, 11], dateCols: [], numFmt: { 4: '0.00', 5: '0.00', 7: '0.00', 8: '0.00', 9: '0.0', 10: '0', 11: '0' }, prefix: 'rd_' };
var RD_FOTO_MAX_ = 60;

function rdRows_() {
  return readRows_(RD_CFG_).map(function (r) {
    var h = {};
    try { h = JSON.parse(String(r[11] || '{}')) || {}; } catch (e) { h = {}; }
    h.id = String(r[0]);
    if (!h.name) h.name = String(r[1] || '');
    if (!Array.isArray(h.photos)) h.photos = [];
    return h;
  });
}
function rdFind_(id) { return rdRows_().filter(function (h) { return h.id === String(id); })[0] || null; }
function rdWrite_(h, sum) {
  var sh = getSheet_(RD_CFG_), row = findRow_(sh, h.id);
  var json = JSON.stringify(h);
  if (json.length > 45000) throw new Error('Data rumah ini terlalu besar. Kurangkan catatan yang panjang.');
  sum = sum || h._sum || {};
  delete h._sum;
  json = JSON.stringify(h);
  var vals = [h.id, str_(h.name, 120), h.saleType || '', Number(h.price) || '', Number(h.mv) || '', h.viewDate || '',
              r2_(sum.totalCash), r2_(sum.monthlyPmt), Math.round((Number(sum.dsrPct) || 0) * 10) / 10, Math.round(Number(sum.checkPct) || 0), Math.round(Number(sum.score) || 0),
              json, fmt_(new Date(), 'yyyy-MM-dd HH:mm')];
  if (row) sh.getRange(row, 1, 1, vals.length).setValues([vals]);
  else sh.appendRow(vals);
}

// Profil pembeli: nilai lalai dari Bajet, boleh diubah (disimpan dalam Script Properties)
function rdProfil_() {
  var auto = { netIncome: 0, existingDebt: 0, cashBudget: 0 };
  try { modRows_('sumberGaji').forEach(function (g) { auto.netIncome += Number(g.amount) || 0; }); } catch (e1) {}
  try {
    var today = todayKey_();
    modRows_('hutang').forEach(function (h) {
      if (h.balance !== '' && Number(h.balance) <= 0) return;
      if (h.endDate && h.endDate < today) return;
      if (h.kind === 'Pinjaman Rumah' && /diari/i.test(h.note || '')) return;
      auto.existingDebt += Number(h.monthly) || 0;
    });
  } catch (e2) {}
  try { auto.cashBudget = budgetCore_(CURRENT_WHO_ || 'Suami').totals.savings || 0; } catch (e3) {}
  auto.netIncome = r2_(auto.netIncome); auto.existingDebt = r2_(auto.existingDebt); auto.cashBudget = r2_(auto.cashBudget);
  var o = {};
  try { o = JSON.parse(prop_('RUMAH_PROFIL') || '{}') || {}; } catch (e4) { o = {}; }
  var pick = function (k, d) { return o[k] === '' || o[k] == null ? d : o[k]; };
  return {
    isFirstHome: o.isFirstHome === false ? false : true,
    netIncome: Number(pick('netIncome', auto.netIncome)) || 0, existingDebt: Number(pick('existingDebt', auto.existingDebt)) || 0,
    cashBudget: Number(pick('cashBudget', auto.cashBudget)) || 0,
    maxDsr: Number(pick('maxDsr', 60)) || 60, loanYears: Number(pick('loanYears', 35)) || 35, interestRate: Number(pick('interestRate', 4.1)) || 4.1,
    auto: auto, manual: { netIncome: o.netIncome != null && o.netIncome !== '', existingDebt: o.existingDebt != null && o.existingDebt !== '', cashBudget: o.cashBudget != null && o.cashBudget !== '' }
  };
}

function rdData() {
  return api_(function () {
    return { success: true, houses: rdRows_(), profile: rdProfil_(), today: todayKey_() };
  });
}
function rdProfilSimpan(p) {
  return write_(function () {
    p = p || {};
    var o = {}, num = function (v, lo, hi) { if (v === '' || v == null) return ''; var n = Number(v); if (!isFinite(n) || n < lo || n > hi) throw new Error('Nilai profil tidak sah.'); return n; };
    o.isFirstHome = p.isFirstHome !== false;
    o.netIncome = num(p.netIncome, 0, 10000000); o.existingDebt = num(p.existingDebt, 0, 10000000); o.cashBudget = num(p.cashBudget, 0, 100000000);
    o.maxDsr = num(p.maxDsr, 10, 100); o.loanYears = num(p.loanYears, 5, 40); o.interestRate = num(p.interestRate, 0, 20);
    PropertiesService.getScriptProperties().setProperty('RUMAH_PROFIL', JSON.stringify(o));
    return { success: true, profile: rdProfil_() };
  });
}

// Simpan rumah. Senarai gambar kekal ikut pelayan (elak tertimpa semasa muat naik), hanya label/nota/nego/cover dari klien.
function rdSimpan(h, sum) {
  return write_(function () {
    h = h || {};
    if (!str_(h.name, 120)) throw new Error('Isi nama projek / taman.');
    if (['Under-con', 'Subsale'].indexOf(h.saleType) < 0) h.saleType = 'Subsale';
    var old = h.id ? rdFind_(h.id) : null;
    if (h.id && !old) throw new Error('Rumah tidak dijumpai.');
    if (!old) h.id = newId_('rd_');
    if (h.mapsUrl && !/^https?:\/\//i.test(h.mapsUrl)) h.mapsUrl = '';
    if (h.albumUrl && !/^https?:\/\//i.test(h.albumUrl)) h.albumUrl = '';
    var meta = {};
    (h.photos || []).forEach(function (x) { if (x && x.id) meta[x.id] = x; });
    h.photos = (old ? old.photos : []).map(function (x) {
      var m = meta[x.id];
      if (m) { x.nego = !!m.nego; x.note = str_(m.note, 200); x.label = str_(m.label || x.label, 60); }
      return x;
    });
    if (h.cover && !h.photos.some(function (x) { return x.id === h.cover; })) h.cover = '';
    delete h.created; h.created = old ? (old.created || todayKey_()) : todayKey_();
    rdWrite_(h, sum);
    return { success: true, id: h.id, house: h };
  });
}
function rdDuplikat(id) {
  return write_(function () {
    var h = rdFind_(id);
    if (!h) throw new Error('Rumah tidak dijumpai.');
    h.id = newId_('rd_'); h.name = str_(h.name + ' (salinan)', 120); h.photos = []; h.cover = ''; h.created = todayKey_();
    rdWrite_(h, {});
    return { success: true, id: h.id };
  });
}
function rdPadam(id) {
  return write_(function () {
    var h = rdFind_(id);
    if (!h) throw new Error('Rumah tidak dijumpai.');
    var r = buangRekod_(RD_CFG_, id);
    h.photos.forEach(function (x) { [x.fid, x.tid].forEach(function (f) { if (f) { try { DriveApp.getFileById(f).setTrashed(true); } catch (e) {} } }); });
    return r;
  });
}

function rdFolder_() {
  var id = prop_('RUMAH_FOLDER_ID'), folder = null;
  if (id) { try { folder = DriveApp.getFolderById(id); if (folder.isTrashed()) folder = null; } catch (e) { folder = null; } }
  if (!folder) {
    folder = DriveApp.createFolder('Hub Rumah Tangga - Diari Rumah');
    PropertiesService.getScriptProperties().setProperty('RUMAH_FOLDER_ID', folder.getId());
  }
  return folder;
}
// Gambar (sudah dimampatkan dalam pelayar): salinan penuh + thumbnail kecil dalam Drive (persendirian)
function rdFoto(id, p) {
  return write_(function () {
    p = p || {};
    var full = String(p.full || ''), thumb = String(p.thumb || '');
    if (!full || full.length > 3000000 || !thumb || thumb.length > 200000) throw new Error('Gambar tidak sah atau terlalu besar.');
    var h = rdFind_(id);
    if (!h) throw new Error('Rumah tidak dijumpai.');
    var slot = /^[a-z0-9_]{2,30}$/.test(p.slot || '') ? p.slot : 'lain';
    if (slot !== 'lain') {   // satu gambar bagi setiap slot: ganti yang lama
      h.photos = h.photos.filter(function (x) {
        if (x.slot !== slot) return true;
        [x.fid, x.tid].forEach(function (f) { if (f) { try { DriveApp.getFileById(f).setTrashed(true); } catch (e) {} } });
        if (h.cover === x.id) h.cover = '';
        return false;
      });
    }
    if (h.photos.length >= RD_FOTO_MAX_) throw new Error('Had ' + RD_FOTO_MAX_ + ' gambar bagi setiap rumah.');
    var base = (h.name + ' - ' + (p.label || slot)).replace(/[\\\/:*?"<>|]/g, '_').substring(0, 90) + ' ' + fmt_(new Date(), 'yyyyMMdd-HHmmss');
    var folder = rdFolder_();
    var f1 = folder.createFile(Utilities.newBlob(Utilities.base64Decode(full), 'image/jpeg', base + '.jpg'));
    var f2 = folder.createFile(Utilities.newBlob(Utilities.base64Decode(thumb), 'image/jpeg', base + ' (kecil).jpg'));
    var ph = { id: 'ph_' + Utilities.getUuid().replace(/-/g, '').substring(0, 10), slot: slot, label: str_(p.label, 60), fid: f1.getId(), tid: f2.getId(),
               url: f1.getUrl(), nego: !!p.nego, note: str_(p.note, 200), at: fmt_(new Date(), 'yyyy-MM-dd HH:mm'), taken: str_(p.taken, 20) };
    h.photos.push(ph);
    if (!h.cover || (slot === 'fasad_depan' && !h.coverManual)) h.cover = ph.id;   // fasad depan = cover lalai
    rdWrite_(h, null);
    return { success: true, photo: ph, cover: h.cover };
  });
}
function rdFotoPadam(id, pid) {
  return write_(function () {
    var h = rdFind_(id);
    if (!h) throw new Error('Rumah tidak dijumpai.');
    h.photos = h.photos.filter(function (x) {
      if (x.id !== pid) return true;
      [x.fid, x.tid].forEach(function (f) { if (f) { try { DriveApp.getFileById(f).setTrashed(true); } catch (e) {} } });
      return false;
    });
    if (h.cover === pid) h.cover = '';
    rdWrite_(h, null);
    return { success: true };
  });
}
// Thumbnail / gambar penuh sebagai data URL. Hanya fail yang tercatat dalam Diari boleh dibaca.
function rdGambar(ids, full) {
  return api_(function () {
    var want = {}, out = {}, n = 0;
    (ids || []).slice(0, 40).forEach(function (x) { want[String(x)] = 1; });
    rdRows_().forEach(function (h) {
      h.photos.forEach(function (x) {
        if (!want[x.id] || n >= (full ? 1 : 40)) return;
        try { out[x.id] = 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(full ? x.fid : x.tid).getBlob().getBytes()); n++; } catch (e) {}
      });
    });
    return { success: true, images: out };
  });
}

// ==========================================
// SELENGGARA RUMAH
// ==========================================
function rmFolder_() {
  var id = prop_('RM_FOLDER_ID'), folder = null;
  if (id) { try { folder = DriveApp.getFolderById(id); if (folder.isTrashed()) folder = null; } catch (e) { folder = null; } }
  if (!folder) {
    folder = DriveApp.createFolder('Hub Rumah Tangga - Selenggara');
    PropertiesService.getScriptProperties().setProperty('RM_FOLDER_ID', folder.getId());
  }
  return folder;
}
function rmHist_(s) {
  return String(s || '').split(';').filter(Boolean).map(function (x) { var p = x.split('|'); return { date: p[0], cost: Number(p[1]) || 0, vendor: p[2] || '', receipt: p[3] || '' }; })
    .filter(function (x) { return /^\d{4}-\d{2}-\d{2}$/.test(x.date); });
}
function rmData() {
  return api_(function () {
    var today = todayKey_(), yr = today.substring(0, 4);
    var jadual = modRows_('rumah'), aset = modRows_('aset'), rosak = modRows_('rosak'), cost = 0, vend = {};
    jadual.forEach(function (o) {
      o.history = rmHist_(o.hist);
      o.history.forEach(function (h) { if (h.date.substring(0, 4) === yr) cost += h.cost; });
    });
    rosak.forEach(function (o) { if (o.status === 'Selesai' && String(o.doneDate).substring(0, 4) === yr) cost += Number(o.cost) || 0; });
    jadual.concat(rosak).forEach(function (o) {
      var n = String(o.vendor || '').trim();
      if (n && (!vend[n.toLowerCase()] || o.vendorPhone)) vend[n.toLowerCase()] = { name: n, phone: o.vendorPhone || (vend[n.toLowerCase()] || {}).phone || '' };
    });
    aset.forEach(function (a) {
      a.nJadual = jadual.filter(function (j) { return j.assetId === a.id; }).length;
      a.nRosak = rosak.filter(function (r) { return r.assetId === a.id; }).length;
    });
    return { success: true, today: today, jadual: jadual, aset: aset, rosak: rosak, costYear: r2_(cost),
             vendors: Object.keys(vend).map(function (k) { return vend[k]; }).sort(function (a, b) { return a.name.localeCompare(b.name); }) };
  });
}
function rmBelanja_(dkey, cost, note, account, receipt, ref) {
  if (!(cost > 0)) return;
  if (ref && modRows_('belanja').some(function (t) { return t.ref === ref; })) return;
  modInsert_('belanja', { date: dkey, amount: r2_(cost), category: 'Rumah', note: str_(note, 200), type: 'Perbelanjaan', pocket: 'Bersama', who: CURRENT_WHO_,
                          account: account || defaultAccount_(CURRENT_WHO_), receipt: str_(receipt, 300), ref: ref || '' });
}
// Q6: siap -> tarikh terakhir, sejarah, kos ke Bajet (dengan akaun)
function rmSiap(id, p) {
  return write_(function () {
    p = p || {};
    var sh = getSheet_(modCfg_('rumah')), row = findRow_(sh, id);
    if (!row) throw new Error('Jadual tidak dijumpai.');
    var o = modFindObj_('rumah', id), dkey = p.date ? normDate_(p.date, tz_()) : todayKey_();
    parseDateKey_(dkey);
    var cost = Number(p.cost) || 0, vendor = str_(p.vendor, 60).replace(/[|;]/g, ' '), receipt = str_(p.receipt, 300).replace(/[|;]/g, '');
    if (vendor) { o.vendor = vendor; if (p.vendorPhone) o.vendorPhone = str_(p.vendorPhone, 20); }
    o.lastDate = dkey;
    if (cost > 0) o.cost = r2_(cost);
    var h = rmHist_(o.hist).filter(function (x) { return x.date !== dkey; });
    h.unshift({ date: dkey, cost: r2_(cost), vendor: vendor || o.vendor || '', receipt: receipt });
    var out = h.slice(0, 8);
    while (out.length && out.map(function (x) { return [x.date, x.cost, x.vendor, x.receipt].join('|'); }).join(';').length > 1450) out.pop();
    o.hist = out.map(function (x) { return [x.date, x.cost, x.vendor, x.receipt].join('|'); }).join(';');
    modWriteObj_('rumah', row, o);
    rmBelanja_(dkey, cost, o.title + (vendor ? ' (' + vendor + ')' : ''), p.account, receipt, 'RUMAH:' + id + ':' + dkey);
    return { success: true };
  });
}
// Q7: kerosakan -> status; Selesai dengan kos masuk Bajet
function rmRosakStatus(id, p) {
  return write_(function () {
    p = p || {};
    var sh = getSheet_(modCfg_('rosak')), row = findRow_(sh, id);
    if (!row) throw new Error('Rekod kerosakan tidak dijumpai.');
    var o = modFindObj_('rosak', id);
    if (['Rosak', 'Dalam tindakan', 'Selesai'].indexOf(p.status) < 0) throw new Error('Status tidak sah.');
    o.status = p.status;
    if (p.vendor) o.vendor = str_(p.vendor, 60);
    if (p.vendorPhone) o.vendorPhone = str_(p.vendorPhone, 20);
    if (p.status === 'Selesai') {
      var dkey = p.date ? normDate_(p.date, tz_()) : todayKey_(); parseDateKey_(dkey);
      o.doneDate = dkey;
      var cost = Number(p.cost) || 0;
      if (cost > 0) o.cost = r2_(cost);
      if (p.receipt) o.receipt = str_(p.receipt, 300);
      rmBelanja_(dkey, cost, 'Baiki: ' + o.title + (o.vendor ? ' (' + o.vendor + ')' : ''), p.account, p.receipt, 'ROSAK:' + id);
    } else o.doneDate = '';
    modWriteObj_('rosak', row, o);
    return { success: true };
  });
}
// Q2: jadual asas pilihan
function rmTemplat(p) {
  return write_(function () {
    p = p || {};
    var last = p.lastDate ? normDate_(p.lastDate, tz_()) : todayKey_(); parseDateKey_(last);
    var have = {}, n = 0;
    modRows_('rumah').forEach(function (r) { have[String(r.title).toLowerCase()] = 1; });
    (p.items || []).forEach(function (it) {
      var t = str_(it.title, 80), m = Number(it.everyMonths);
      if (!t || have[t.toLowerCase()] || !(m > 0)) return;
      modInsert_('rumah', { title: t, lastDate: last, everyMonths: Math.round(m), cost: '', note: '', remind: 14, area: RM_AREA_.indexOf(it.area) > -1 ? it.area : 'Seluruh rumah' });
      have[t.toLowerCase()] = 1; n++;
    });
    return { success: true, added: n };
  });
}
// Gambar peralatan / kerosakan (dikecilkan dalam pelayar) dan lampiran resit
function rmFoto(key, id, b64) { if (key !== 'aset' && key !== 'rosak') return { success: false, message: 'Modul tidak sah.' }; return fotoSimpan(key, id, b64); }
function rmFotoGet(key, ids) { if (key !== 'aset' && key !== 'rosak') return { success: false, message: 'Modul tidak sah.' }; return fotoAmbil(key, ids); }
function rmUpload(name, mime, b64) {
  return api_(function () {
    var s = String(b64 || '');
    if (!s || s.length > 14000000) throw new Error('Fail tidak sah atau terlalu besar (maks 10MB).');
    if (!/^(image\/(png|jpe?g|webp|heic|heif)|application\/pdf)$/i.test(String(mime || ''))) throw new Error('Hanya gambar atau PDF.');
    var f = rmFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(s), mime, str_(name, 120).replace(/[\\\/:*?"<>|]/g, '_') || 'resit'));
    return { success: true, url: f.getUrl() };
  });
}

// ==========================================
// GAMBAR GENERIK (peralatan, kerosakan, resepi, wishlist) — fail persendirian dalam Drive
// ==========================================
var FOTO_CFG_ = { aset: ['photo', 'RM_FOLDER_ID', 'Hub Rumah Tangga - Selenggara'], rosak: ['photo', 'RM_FOLDER_ID', 'Hub Rumah Tangga - Selenggara'],
                  resepi: ['photo', 'RESEPI_FOLDER_ID', 'Hub Rumah Tangga - Resepi'], wishlist: ['image', 'WISH_FOLDER_ID', 'Hub Rumah Tangga - Wishlist'] };
function fotoFolder_(key) {
  var c = FOTO_CFG_[key], id = prop_(c[1]), folder = null;
  if (id) { try { folder = DriveApp.getFolderById(id); if (folder.isTrashed()) folder = null; } catch (e) { folder = null; } }
  if (!folder) { folder = DriveApp.createFolder(c[2]); PropertiesService.getScriptProperties().setProperty(c[1], folder.getId()); }
  return folder;
}
function fotoId_(key, v) { v = String(v || ''); return key === 'wishlist' ? (v.indexOf('drive:') === 0 ? v.substring(6) : '') : v; }
function fotoSimpan(key, id, b64) {
  return write_(function () {
    if (!FOTO_CFG_[key]) throw new Error('Modul tidak sah.');
    var s = String(b64 || '');
    if (!s || s.length > 1500000) throw new Error('Gambar tidak sah atau terlalu besar.');
    var sh = getSheet_(modCfg_(key)), row = findRow_(sh, id);
    if (!row) throw new Error('Rekod tidak dijumpai.');
    var o = modFindObj_(key, id), fld = FOTO_CFG_[key][0];
    var nm = str_((o.name || o.title || o.item || key) + ' ' + todayKey_(), 90).replace(/[\\\/:*?"<>|]/g, '_') + '.jpg';
    var f = fotoFolder_(key).createFile(Utilities.newBlob(Utilities.base64Decode(s), 'image/jpeg', nm));
    var old = fotoId_(key, o[fld]);
    if (old) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) {} }
    o[fld] = key === 'wishlist' ? 'drive:' + f.getId() : f.getId();
    modWriteObj_(key, row, o);
    return { success: true, photo: o[fld] };
  });
}
function fotoAmbil(key, ids) {
  return api_(function () {
    if (!FOTO_CFG_[key]) throw new Error('Modul tidak sah.');
    var want = {}, out = {}, fld = FOTO_CFG_[key][0];
    (ids || []).slice(0, 40).forEach(function (x) { want[String(x)] = 1; });
    modRows_(key).forEach(function (o) {
      var fid = fotoId_(key, o[fld]);
      if (!want[o.id] || !fid) return;
      try { out[o.id] = 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(fid).getBlob().getBytes()); } catch (e) {}
    });
    return { success: true, photos: out };
  });
}

// ==========================================
// DOKUMEN PENTING
// ==========================================
function dokFiles_(o) {
  var a = [];
  try { a = JSON.parse(o.files || '[]'); } catch (e) { a = []; }
  if (!Array.isArray(a)) a = [];
  a = a.filter(function (f) { return f && /^https?:\/\//i.test(f.u || ''); });
  if (o.link && /^https?:\/\//i.test(o.link) && !a.some(function (f) { return f.u === o.link; })) a.unshift({ u: o.link, n: 'Fail', d: '' });
  return a.slice(0, 5);
}
function dokOrang_() {
  var out = ['Suami', 'Isteri'];
  try { modRows_('anak').forEach(function (a) { if (a.name && out.indexOf(a.name) < 0) out.push(a.name); }); } catch (e) {}
  out.push('Keluarga');
  return out;
}
// Q2: fail berkaitan dari modul lain (baca sahaja, tiada salinan)
function dokLain_() {
  var items = [], folders = [];
  var push = function (src, t, u, d) { if (u && !/^https?:\/\//i.test(u)) u = ''; items.push({ src: src, t: str_(t, 120), u: u || '', d: d || '' }); };
  try { modRows_('belanja').forEach(function (t) { if (t.receipt && /^KERETA:/.test(t.ref || '')) push('Kenderaan', t.note, t.receipt, t.date); }); } catch (e1) {}
  try { modRows_('rumah').forEach(function (o) { rmHist_(o.hist).forEach(function (h) { if (h.receipt) push('Selenggara', o.title, h.receipt, h.date); }); }); } catch (e2) {}
  try { modRows_('rosak').forEach(function (o) { if (o.receipt) push('Kerosakan', o.title, o.receipt, o.doneDate); }); } catch (e3) {}
  try { modRows_('aset').forEach(function (a) { if (a.warranty) push('Peralatan', 'Waranti ' + a.name + ' hingga ' + a.warranty, '', a.buyDate); }); } catch (e4) {}
  try { rdRows_().forEach(function (h) { if (/^https?:\/\//i.test(h.albumUrl || '')) push('Diari Rumah', 'Album ' + h.name, h.albumUrl, h.viewDate); }); } catch (e5) {}
  try { modRows_('rawatan').forEach(function (r) { dokFiles_(r).forEach(function (f) { push('Kesihatan', r.reason + ' (' + r.who + ') · ' + f.n, f.u, r.date); }); }); } catch (e6) {}
  [['KS_FOLDER_ID', 'Kesihatan'], ['DOCS_FOLDER_ID', 'Dokumen Penting'], ['KERETA_FOLDER_ID', 'Kenderaan'], ['RM_FOLDER_ID', 'Selenggara'], ['RUMAH_FOLDER_ID', 'Diari Rumah'], ['TAKWIM_FOLDER_ID', 'Takwim sekolah']].forEach(function (f) {
    var id = prop_(f[0]); if (!id) return;
    try { var fo = DriveApp.getFolderById(id); if (!fo.isTrashed()) folders.push({ n: f[1], u: fo.getUrl() }); } catch (e) {}
  });
  items.sort(function (a, b) { return String(b.d) < String(a.d) ? -1 : 1; });
  return { items: items.slice(0, 80), folders: folders };
}
function dokData() {
  return api_(function () {
    var rows = modRows_('dokumen').map(function (o) { o.fileList = dokFiles_(o); return o; });
    return { success: true, rows: rows, orang: dokOrang_(), lain: dokLain_() };
  });
}
function dokSimpanFail_(o, list) {
  o.files = JSON.stringify(list.map(function (f) { return { u: f.u, n: str_(f.n, 60), d: f.d || '' }; }));
  o.link = list.length ? list[0].u : '';
}
// Q4: hingga 5 fail bagi setiap dokumen
function dokFail(id, p) {
  return write_(function () {
    p = p || {};
    var sh = getSheet_(modCfg_('dokumen')), row = findRow_(sh, id);
    if (!row) throw new Error('Dokumen tidak dijumpai.');
    var o = modFindObj_('dokumen', id), list = dokFiles_(o);
    if (list.length >= 5) throw new Error('Had 5 fail bagi setiap dokumen. Padam fail lama dahulu.');
    var s = String(p.b64 || '');
    if (!s || s.length > 14000000) throw new Error('Fail tidak sah atau terlalu besar (maks 10MB).');
    if (!/^(image\/(png|jpe?g|webp|heic|heif)|application\/pdf)$/i.test(String(p.mime || ''))) throw new Error('Hanya gambar atau PDF dibenarkan.');
    var nm = str_(p.name, 60) || ('Fail ' + (list.length + 1));
    var file = docsFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(s), p.mime, str_(o.title + ' - ' + nm, 110).replace(/[\\\/:*?"<>|]/g, '_')));
    list.push({ u: file.getUrl(), n: nm, d: todayKey_() });
    dokSimpanFail_(o, list);
    modWriteObj_('dokumen', row, o);
    return { success: true, files: list };
  });
}
function dokFailPadam(id, idx) {
  return write_(function () {
    var sh = getSheet_(modCfg_('dokumen')), row = findRow_(sh, id);
    if (!row) throw new Error('Dokumen tidak dijumpai.');
    var o = modFindObj_('dokumen', id), list = dokFiles_(o), f = list[Number(idx)];
    if (!f) throw new Error('Fail tidak dijumpai.');
    var m = String(f.u).match(/\/d\/([\w-]{20,})/) || String(f.u).match(/[?&]id=([\w-]{20,})/);
    if (m) { try { var df = DriveApp.getFileById(m[1]); df.getParents().hasNext() && df.setTrashed(true); } catch (e) {} }
    list.splice(Number(idx), 1);
    dokSimpanFail_(o, list);
    modWriteObj_('dokumen', row, o);
    return { success: true, files: list };
  });
}
// Q3: perbaharui -> tarikh luput baharu, kos ke Bajet
function dokPerbaharui(id, p) {
  return write_(function () {
    p = p || {};
    var sh = getSheet_(modCfg_('dokumen')), row = findRow_(sh, id);
    if (!row) throw new Error('Dokumen tidak dijumpai.');
    var o = modFindObj_('dokumen', id);
    var nk = normDate_(p.expiry, tz_()); parseDateKey_(nk);
    if (o.expiry && nk <= o.expiry) throw new Error('Tarikh luput baharu mesti selepas ' + o.expiry + '.');
    var dkey = p.date ? normDate_(p.date, tz_()) : todayKey_(); parseDateKey_(dkey);
    var cost = Number(p.cost) || 0;
    if (cost > 0) {
      var cat = { 'Kesihatan': 'Kesihatan', 'Pendidikan': 'Pendidikan', 'Geran Kenderaan': 'Kenderaan', 'Lesen Memandu': 'Kenderaan', 'Hartanah': 'Rumah' }[o.category] || 'Lain-lain';
      modInsert_('belanja', { date: dkey, amount: r2_(cost), category: cat, note: 'Perbaharui ' + o.title + (o.holder ? ' (' + o.holder + ')' : ''), type: 'Perbelanjaan', pocket: 'Bersama',
                              who: CURRENT_WHO_, account: p.account || defaultAccount_(CURRENT_WHO_), ref: 'DOK:' + id + ':' + nk });
    }
    o.expiry = nk;
    if (p.number) o.number = str_(p.number, 60);
    modWriteObj_('dokumen', row, o);
    return { success: true };
  });
}

// ==========================================
// RESEPI (dalam Dapur)
// ==========================================
function resepiData() {
  return api_(function () {
    var dapur = modRows_('dapur').filter(function (i) { return i.kind !== 'Sekali'; });
    var stock = dapur.filter(function (i) { return i.status !== 'Habis'; }).map(function (i) { return i.name.toLowerCase(); });
    var rows = modRows_('resepi').map(function (o) {
      var ings = splitList_(o.ingredients), have = [], missing = [], items = [], seen = {};
      ings.forEach(function (i) {
        (inStock_(i, stock) ? have : missing).push(i);
        var g = i.toLowerCase();
        dapur.forEach(function (d) {
          var n = d.name.toLowerCase();
          if (!seen[d.id] && n.length >= 3 && g.length >= 3 && (n.indexOf(g) > -1 || g.indexOf(n) > -1)) { seen[d.id] = 1; items.push({ id: d.id, name: d.name, status: d.status }); }
        });
      });
      o.have = have; o.missing = missing; o.items = items;
      o.pct = ings.length ? Math.round(have.length / ings.length * 100) : 0;
      return o;
    });
    return { success: true, rows: rows };
  });
}
function resepiFav(id) {
  return write_(function () {
    var sh = getSheet_(modCfg_('resepi')), row = findRow_(sh, id);
    if (!row) throw new Error('Resepi tidak dijumpai.');
    var o = modFindObj_('resepi', id); o.fav = o.fav === 'Ya' ? '' : 'Ya';
    modWriteObj_('resepi', row, o);
    return { success: true, fav: o.fav };
  });
}
// Q9: dah masak -> catat pada resepi; status bahan dikemas kini (Habis/Sikit masuk Senarai Beli)
function resepiMasak(id, p) {
  return write_(function () {
    p = p || {};
    var sh = getSheet_(modCfg_('resepi')), row = findRow_(sh, id);
    if (!row) throw new Error('Resepi tidak dijumpai.');
    var o = modFindObj_('resepi', id);
    o.lastCooked = todayKey_(); o.cookCount = (Number(o.cookCount) || 0) + 1;
    modWriteObj_('resepi', row, o);
    var n = 0;
    (p.updates || []).slice(0, 40).forEach(function (u) {
      if (DK_STATUS_.indexOf(u.status) < 0) return;
      var r = dapurSet(u.id, { status: u.status });
      if (r && r.success !== false) n++;
    });
    return { success: true, updated: n, count: o.cookCount };
  });
}

// ==========================================
// TUMBESARAN (dalam profil Anak)
// ==========================================
function tbInterval_(ageM) { return ageM < 24 ? 1 : ageM < 60 ? 3 : 6; }

// ==========================================
// WISHLIST
// ==========================================
// Sekali sahaja: gambar data-URL lama -> Drive; jenis "Tugasan" -> modul Tugasan
function wlMigrate_() {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('WISHLIST_V2')) return;
  withLock_(60000, function () {
    if (P.getProperty('WISHLIST_V2')) return;
    var moved = 0, imgs = 0;
    try { var r = migrateWishlistTasks(); moved = (r && r.moved) || 0; } catch (e) {}
    var sh = getSheet_(modCfg_('wishlist'));
    modRows_('wishlist').forEach(function (o) {
      var img = String(o.image || '');
      if (!/^data:image\/[a-z]+;base64,/i.test(img)) return;
      try {
        var f = fotoFolder_('wishlist').createFile(Utilities.newBlob(Utilities.base64Decode(img.split(',')[1]), 'image/jpeg', str_(o.item, 80).replace(/[\\\/:*?"<>|]/g, '_') + '.jpg'));
        var row = findRow_(sh, o.id);
        if (row) { o.image = 'drive:' + f.getId(); modWriteObj_('wishlist', row, o); imgs++; }
      } catch (e2) {}
    });
    P.setProperty('WISHLIST_V2', dkStamp_() + ' (' + moved + ' tugasan, ' + imgs + ' gambar)');
  });
}
function wlData() {
  return api_(function () {
    wlMigrate_();
    var goals = {};
    try { tabungState_(null).forEach(function (g) { goals[g.id] = g; }); } catch (e) { goals = {}; }
    var rows = modRows_('wishlist').filter(function (o) { return o.type !== 'Tugasan'; }).map(function (o) {
      var g = o.goalId ? goals[o.goalId] : null;
      o.goal = g ? { id: g.id, title: g.title, total: g.total, target: g.target, reached: g.reached } : null;
      o.ext = /^https?:\/\//i.test(o.image || '') ? o.image : '';
      o.hasPhoto = String(o.image || '').indexOf('drive:') === 0;
      if (o.hasPhoto) o.image = 'drive';
      else if (!o.ext) o.image = '';
      return o;
    });
    return { success: true, rows: rows };
  });
}
// Q14: jadikan tabung (sasaran = anggaran harga)
function wlTabung(id) {
  return write_(function () {
    var sh = getSheet_(modCfg_('wishlist')), row = findRow_(sh, id);
    if (!row) throw new Error('Item tidak dijumpai.');
    var o = modFindObj_('wishlist', id);
    if (o.goalId && modFindObj_('tabung', o.goalId)) return { success: true, goalId: o.goalId, existed: true };
    var target = Number(o.estimate) || 0;
    if (!(target > 0)) throw new Error('Isi anggaran harga dahulu untuk dijadikan sasaran tabung.');
    var owner = o.category === 'Suami' || o.category === 'Isteri' ? o.category : 'Bersama';
    var acc = '';
    try { var sv = modRows_('akaun').filter(function (a) { return a.kind === 'Simpanan' && (owner === 'Bersama' || a.owner === owner); }); if (sv.length === 1) acc = sv[0].id; } catch (e) {}
    o.goalId = modInsert_('tabung', { title: str_('🎁 ' + o.item, 80), target: r2_(target), saved: 0, targetDate: o.targetDate || '', note: 'Dari Wishlist', monthly: '', owner: owner, account: acc });
    modWriteObj_('wishlist', row, o);
    return { success: true, goalId: o.goalId, needAccount: !acc };
  });
}
// Q14: beli -> belanja dengan akaun; boleh guna wang tabung dahulu
function wlBeli(id, p) {
  return write_(function () {
    p = p || {};
    var sh = getSheet_(modCfg_('wishlist')), row = findRow_(sh, id);
    if (!row) throw new Error('Item tidak dijumpai.');
    var o = modFindObj_('wishlist', id);
    var dkey = p.date ? normDate_(p.date, tz_()) : todayKey_(); parseDateKey_(dkey);
    var price = p.price === '' || p.price == null ? 0 : Number(p.price);
    if (!isFinite(price) || price < 0) throw new Error('Harga tidak sah.');
    var cats = EXP_CATS_.slice();
    try { modRows_('kategori').forEach(function (k) { if (k.name) cats.push(k.name); }); } catch (eC) {}
    var cat = cats.indexOf(p.category) > -1 ? p.category : (o.category === 'Anak' ? 'Anak' : o.category === 'Rumah' ? 'Rumah' : 'Lain-lain');
    var fromGoal = 0;
    if (price > 0 && p.fromGoal && o.goalId) {
      var g = tabungState_(null).filter(function (x) { return x.id === o.goalId; })[0];
      fromGoal = g ? r2_(Math.min(price, Math.max(0, g.total))) : 0;
      if (fromGoal > 0) {
        var rk = tabungKeluar(o.goalId, { amount: fromGoal, date: dkey, mode: 'belanja', category: cat, note: o.item });
        if (rk && rk.success === false) throw new Error(rk.message || 'Gagal mengeluarkan dari tabung.');
      }
    }
    var rest = r2_(price - fromGoal);
    if (rest > 0 && p.log !== false) {
      modInsert_('belanja', { date: dkey, amount: rest, category: cat, note: 'Wishlist: ' + o.item, type: 'Perbelanjaan', pocket: 'Bersama', who: CURRENT_WHO_,
                              account: p.account || defaultAccount_(CURRENT_WHO_), ref: 'WISH:' + id });
    }
    o.status = 'completed'; o.doneDate = dkey; o.price = price > 0 ? r2_(price) : ''; o.account = p.account || '';
    modWriteObj_('wishlist', row, o);
    return { success: true, fromGoal: fromGoal, rest: rest };
  });
}
function wlBatal(id) {
  return write_(function () {
    var sh = getSheet_(modCfg_('wishlist')), row = findRow_(sh, id);
    if (!row) throw new Error('Item tidak dijumpai.');
    var o = modFindObj_('wishlist', id); o.status = 'pending'; o.doneDate = ''; o.price = '';
    modWriteObj_('wishlist', row, o);
    return { success: true };
  });
}

// ==========================================
// BAJET: kad kredit, semak baki, berulang, amaran had, laporan tempoh
// ==========================================
var BJ_DIRTY_ = false;

// Q9: tarikh penyata terakhir, jumlah perlu bayar penuh & tarikh akhir bayar
function kadInfo_(a, balance, txns, today) {
  var limit = Number(a.limit) || 0, sd = Math.min(28, Math.max(1, Number(a.stmtDay) || 0)), dd = Math.min(28, Math.max(1, Number(a.dueDay) || 0));
  var info = { limit: limit, owed: r2_(Math.max(0, -balance)), avail: limit ? r2_(limit + balance) : null, stmt: '', due: '', perlu: 0 };
  if (!Number(a.stmtDay)) return info;
  var t = parseDateKey_(today), stmt = new Date(t.getFullYear(), t.getMonth(), sd);
  if (stmt > t) stmt = new Date(t.getFullYear(), t.getMonth() - 1, sd);
  info.stmt = fmt_(stmt, 'yyyy-MM-dd');
  var due = Number(a.dueDay) ? new Date(stmt.getFullYear(), stmt.getMonth() + (dd > sd ? 0 : 1), dd) : new Date(stmt.getFullYear(), stmt.getMonth(), stmt.getDate() + 20);
  info.due = fmt_(due, 'yyyy-MM-dd');
  // baki pada tarikh penyata (transaksi sehingga hari itu)
  var bal = Number(a.opening) || 0, since = a.openingDate || '', paidAfter = 0;
  txns.forEach(function (x) {
    if (since && x.date < since) return;
    var amt = Number(x.amount) || 0, ty = txType_(x);
    if (x.date <= info.stmt) {
      if (ty === 'Pindahan') { if (x.account === a.id) bal -= amt; if (x.toAccount === a.id) bal += amt; }
      else if (ty === 'Pelarasan') { if (x.account === a.id) bal += amt; }
      else if (x.account === a.id) bal += ty === 'Pendapatan' ? amt : -amt;
    } else if ((ty === 'Pindahan' && x.toAccount === a.id) || (ty === 'Pendapatan' && x.account === a.id)) paidAfter += amt;
  });
  info.stmtOwed = r2_(Math.max(0, -bal));
  info.perlu = r2_(Math.max(0, info.stmtOwed - paidAfter));
  return info;
}
function kadBayar(id, p) {
  return write_(function () {
    p = p || {};
    var a = modFindObj_('akaun', id);
    if (!a || a.kind !== 'Kad kredit') throw new Error('Kad kredit tidak dijumpai.');
    var amt = Number(p.amount);
    if (!(amt > 0)) throw new Error('Jumlah tidak sah.');
    if (!p.from || p.from === id) throw new Error('Pilih akaun pembayar.');
    var dkey = p.date ? normDate_(p.date, tz_()) : todayKey_(); parseDateKey_(dkey);
    modInsert_('belanja', { date: dkey, amount: r2_(amt), category: 'Pindahan', note: 'Bayar kad ' + a.name, type: 'Pindahan', pocket: 'Bersama', who: CURRENT_WHO_,
                            account: p.from, toAccount: id, ref: 'KAD:' + id + ':' + dkey });
    return { success: true };
  });
}

// Q4: semak baki dengan app bank -> pelarasan (bukan belanja / pendapatan)
function akaunSemak(id, p) {
  return write_(function () {
    p = p || {};
    var sh = getSheet_(modCfg_('akaun')), row = findRow_(sh, id);
    if (!row) throw new Error('Akaun tidak dijumpai.');
    var actual = Number(String(p.actual).replace(/,/g, ''));
    if (!isFinite(actual)) throw new Error('Baki tidak sah.');
    var dkey = p.date ? normDate_(p.date, tz_()) : todayKey_(); parseDateKey_(dkey);
    var a = modFindObj_('akaun', id), txns = modRows_('belanja').filter(function (t) { return t.date <= dkey; });
    var cur = computeBudget_({ today: dkey, per: { start: dkey, end: dkey }, txns: txns, accounts: [a], me: CURRENT_WHO_ }).accounts[0].balance;
    var diff = r2_(actual - cur);
    if (Math.abs(diff) >= 0.01) {
      modInsert_('belanja', { date: dkey, amount: diff, category: 'Pelarasan', note: 'Pelarasan baki ' + a.name + ' (semak dengan bank)', type: 'Pelarasan', pocket: 'Bersama',
                              who: CURRENT_WHO_, account: id, ref: 'SEMAK:' + id + ':' + dkey });
    }
    a.lastCheck = dkey;
    modWriteObj_('akaun', row, a);
    return { success: true, diff: diff, before: cur };
  });
}

// Q5: pindahan / belanja berulang
MODULES_.berulang = {
  title: 'Berulang', sheet: 'Berulang', prefix: 'br_',
  titleOf: function (o) { return o.title; },
  fields: [
    fld_('title', 'Nama', 'text', { req: true, max: 60, ph: 'cth: Duit belanja isteri, Sedekah bulanan' }),
    fld_('kind', 'Jenis', 'select', { opts: ['Pindahan', 'Perbelanjaan'], half: true }),
    fld_('amount', 'Jumlah (RM)', 'num', { req: true, fmt: '0.00', half: true }),
    fld_('account', 'Dari akaun', 'acct', { max: 60 }),
    fld_('toAccount', 'Ke akaun (pindahan)', 'acct', { max: 60 }),
    fld_('category', 'Kategori (perbelanjaan)', 'cat'),
    fld_('schedule', 'Bila', 'select', { opts: ['Setiap hari gaji', 'Tarikh tetap bulanan'], half: true }),
    fld_('day', 'Hari dalam bulan (tarikh tetap)', 'num', { fmt: '0', half: true }),
    fld_('who', 'Oleh', 'select', { opts: ['Suami', 'Isteri'], half: true }),
    fld_('active', 'Aktif', 'select', { opts: ['Ya', 'Tidak'], half: true }),
    fld_('note', 'Catatan', 'text', { max: 200 }),
    fld_('since', 'Mula dari', 'date', { hide: true })
  ],
  beforeSave: function (v) {
    if (!v.since) v.since = todayKey_();
    if (v.kind === 'Pindahan' && (!v.account || !v.toAccount || v.account === v.toAccount)) throw new Error('Pindahan perlukan akaun asal dan akaun destinasi yang berbeza.');
    if (v.schedule === 'Tarikh tetap bulanan' && !(Number(v.day) >= 1 && Number(v.day) <= 28)) throw new Error('Isi hari dalam bulan (1–28).');
    if (!(Number(v.amount) > 0)) throw new Error('Jumlah mesti lebih daripada 0.');
  }
};
function berulangTarikh_(o, from, to, dates) {
  var out = [];
  if (o.schedule === 'Tarikh tetap bulanan') {
    var d = parseDateKey_(from), day = Math.min(28, Math.max(1, Number(o.day) || 1));
    var cur = new Date(d.getFullYear(), d.getMonth(), day);
    if (fmt_(cur, 'yyyy-MM-dd') < from) cur = new Date(d.getFullYear(), d.getMonth() + 1, day);
    for (var i = 0; i < 40; i++) { var k = fmt_(cur, 'yyyy-MM-dd'); if (k > to) break; out.push(k); cur = new Date(cur.getFullYear(), cur.getMonth() + 1, day); }
  } else (dates || payDates_()).forEach(function (k) { if (k >= from && k <= to) out.push(k); });
  return out;
}
// Masuk komitmen: perbelanjaan, atau pindahan ke akaun Simpanan (wang keluar daripada "boleh belanja")
function berulangCommit_(per, txns) {
  var save = {}, refs = {}, buang = autoDipadam_();
  modRows_('akaun').forEach(function (a) { if (a.kind === 'Simpanan') save[a.id] = 1; });
  txns.forEach(function (t) { if (t.ref) refs[t.ref] = true; });
  var out = [], dates = payDates_();
  modRows_('berulang').forEach(function (o) {
    if (o.active === 'Tidak') return;
    if (o.kind === 'Pindahan' && !save[o.toAccount]) return;
    berulangTarikh_(o, per.start < (o.since || per.start) ? o.since : per.start, per.end, dates).forEach(function (d) {
      if (buang['ULANG:' + o.id + ':' + d]) return;   // sengaja dipadam: bukan lagi komitmen tempoh ini
      out.push({ title: o.title, amount: Number(o.amount) || 0, paid: refs['ULANG:' + o.id + ':' + d] ? Number(o.amount) || 0 : 0 });
    });
  });
  return out;
}
function berulangRun_(dates, today) {
  var todo = function () {
    var refs = autoDipadam_(), list = [];
    modRows_('belanja').forEach(function (t) { if (t.ref) refs[t.ref] = true; });
    modRows_('berulang').forEach(function (o) {
      if (o.active === 'Tidak' || !(Number(o.amount) > 0)) return;
      var from = o.since || today;
      berulangTarikh_(o, from, today, dates).forEach(function (d) { var ref = 'ULANG:' + o.id + ':' + d; if (!refs[ref]) { refs[ref] = 1; list.push({ o: o, d: d, ref: ref }); } });
    });
    return list;
  };
  if (!todo().length) return 0;
  return withLock_(15000, function () {
    var list = todo();
    list.forEach(function (x) {
      var o = x.o, pin = o.kind === 'Pindahan';
      modInsert_('belanja', { date: x.d, amount: Number(o.amount), category: pin ? 'Pindahan' : (o.category || 'Lain-lain'), note: o.title, type: pin ? 'Pindahan' : 'Perbelanjaan',
                              pocket: 'Bersama', who: o.who || CURRENT_WHO_ || 'Suami', account: o.account || defaultAccount_(o.who || 'Suami'), toAccount: pin ? o.toAccount : '', ref: x.ref });
    });
    return list.length;
  }) || 0;
}

// Q2: amaran had kategori (80% & 100%), sekali bagi setiap tahap setiap tempoh. Kepada Suami (bajet tidak dihantar kepada Isteri / group).
function hadCheck_() {
  var chat = prop_('TG_CHAT_SUAMI');
  if (!chat || !prop_('TELEGRAM_BOT_TOKEN') || !tgOn_('Suami', 'had')) return;
  var limits = modRows_('bajet').filter(function (b) { return Number(b.limit) > 0; });
  if (!limits.length) return;
  var per = budgetPeriod_(todayKey_(), payDates_()), spent = {};
  modRows_('belanja').forEach(function (t) {
    if (txType_(t) === 'Perbelanjaan' && t.date >= per.start && t.date <= per.end) spent[t.category] = (spent[t.category] || 0) + (Number(t.amount) || 0);
  });
  var P = PropertiesService.getScriptProperties(), st = {};
  try { st = JSON.parse(P.getProperty('HAD_ALERT') || '{}') || {}; } catch (e) { st = {}; }
  if (st.p !== per.start) st = { p: per.start, s: {} };
  var msgs = [];
  limits.forEach(function (b) {
    var sp = r2_(spent[b.category] || 0), L = Number(b.limit), pct = sp / L * 100, lvl = pct >= 100 ? 100 : pct >= 80 ? 80 : 0;
    if (lvl > (st.s[b.category] || 0)) {
      st.s[b.category] = lvl;
      msgs.push(lvl === 100 ? '🔴 Had ' + b.category + ' telah dilepasi: RM ' + sp.toFixed(2) + ' / RM ' + L.toFixed(2) + ' (' + Math.round(pct) + '%).'
                            : '⚠️ Had ' + b.category + ' hampir habis: RM ' + sp.toFixed(2) + ' / RM ' + L.toFixed(2) + ' (' + Math.round(pct) + '%). Baki RM ' + r2_(L - sp).toFixed(2) + ' untuk ' + per.daysLeft + ' hari.');
    }
  });
  if (!msgs.length) return;
  P.setProperty('HAD_ALERT', JSON.stringify(st));
  try { tgSend_(chat, msgs.join('\n')); } catch (e2) { console.error('hadCheck', e2); }
}

// Q7: laporan tempoh gaji yang baru tamat
function laporanTempoh_(today) {
  today = today || todayKey_();
  var dates = payDates_(), cur = budgetPeriod_(today, dates);
  var prevStart = '', starts = dates.filter(function (d) { return d < cur.start; });
  if (!starts.length) return null;
  var periods = [];
  for (var i = starts.length - 1; i >= 0 && periods.length < 4; i--) {
    var st = starts[i], en = addDays_(i + 1 < starts.length ? starts[i + 1] : cur.start, -1);
    periods.push({ start: st, end: en });
  }
  var p = periods[0], hist = periods.slice(1), txns = modRows_('belanja');
  var inP = function (q, ty) { return txns.filter(function (t) { return t.date >= q.start && t.date <= q.end && txType_(t) === ty; }); };
  var sum = function (l) { return r2_(l.reduce(function (a, t) { return a + (Number(t.amount) || 0); }, 0)); };
  var exp = inP(p, 'Perbelanjaan'), inc = inP(p, 'Pendapatan'), byCat = {}, avg = {};
  exp.forEach(function (t) { byCat[t.category] = r2_((byCat[t.category] || 0) + (Number(t.amount) || 0)); });
  hist.forEach(function (q) { inP(q, 'Perbelanjaan').forEach(function (t) { avg[t.category] = (avg[t.category] || 0) + (Number(t.amount) || 0) / hist.length; }); });
  var limits = {}; modRows_('bajet').forEach(function (b) { if (Number(b.limit) > 0) limits[b.category] = (limits[b.category] || 0) + Number(b.limit); });
  var cats = Object.keys(byCat).concat(Object.keys(avg).filter(function (c) { return !(c in byCat); })).map(function (c) {
    var v = byCat[c] || 0, a = r2_(avg[c] || 0);
    return { cat: c, amount: v, avg: a, diff: r2_(v - a), limit: limits[c] || 0 };
  }).sort(function (a, b) { return b.amount - a.amount; });
  var e = sum(exp), i2 = sum(inc), lim = Object.keys(limits).reduce(function (a, k) { return a + limits[k]; }, 0);
  return {
    start: p.start, end: p.end, expense: e, income: i2, saved: r2_(i2 - e), rate: i2 > 0 ? Math.round((i2 - e) / i2 * 100) : null,
    limitTotal: r2_(lim), over: cats.filter(function (c) { return c.limit && c.amount > c.limit; }).map(function (c) { return c.cat; }),
    naik: cats.filter(function (c) { return hist.length && c.avg > 0 && c.diff > 0; }).sort(function (a, b) { return b.diff - a.diff; }).slice(0, 3),
    turun: cats.filter(function (c) { return hist.length && c.avg > 0 && c.diff < 0; }).sort(function (a, b) { return a.diff - b.diff; }).slice(0, 3),
    cats: cats, top: exp.slice().sort(function (a, b) { return (Number(b.amount) || 0) - (Number(a.amount) || 0); }).slice(0, 3)
      .map(function (t) { return { date: t.date, note: t.note || t.category, amount: Number(t.amount) || 0, category: t.category }; }),
    histN: hist.length
  };
}
function laporanTempoh() { return api_(function () { return { success: true, report: laporanTempoh_() }; }); }
function laporanTeks_(r) {
  var f = function (n) { return 'RM ' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var d = function (k) { return fmt_(parseDateKey_(k), 'dd/MM'); };
  var L = ['📊 Laporan tempoh gaji ' + d(r.start) + ' – ' + d(r.end), '',
           'Pendapatan ' + f(r.income) + ' · Belanja ' + f(r.expense) + (r.limitTotal ? ' (had ' + f(r.limitTotal) + ')' : ''),
           r.rate !== null ? 'Baki tempoh: ' + f(r.saved) + ' (' + r.rate + '% daripada pendapatan)' : ''];
  if (r.over.length) L.push('🔴 Melebihi had: ' + r.over.join(', '));
  if (r.naik.length) L.push('⬆️ Naik berbanding purata ' + r.histN + ' tempoh: ' + r.naik.map(function (c) { return c.cat + ' +' + f(c.diff); }).join(', '));
  if (r.turun.length) L.push('⬇️ Turun: ' + r.turun.map(function (c) { return c.cat + ' −' + f(-c.diff); }).join(', '));
  if (r.top.length) L.push('', 'Belanja terbesar:', r.top.map(function (t, i) { return (i + 1) + '. ' + t.note + ' ' + f(t.amount); }).join('\n'));
  return L.filter(function (x) { return x !== ''; }).join('\n').replace(/\n(?=Belanja terbesar)/, '\n\n');
}
// Dipanggil oleh telegramPoll: sekali sehari menyemak sama ada hari ini hari gaji (selepas 8 pagi)
function laporanTick_() {
  var P = PropertiesService.getScriptProperties(), today = todayKey_();
  if (P.getProperty('RPT_CHECK') === today || Number(fmt_(new Date(), 'H')) < 8) return;
  P.setProperty('RPT_CHECK', today);
  if (payDates_().indexOf(today) < 0) return;
  var chat = prop_('TG_CHAT_SUAMI');
  if (!chat || !tgOn_('Suami', 'laporan')) return;
  var r = laporanTempoh_(today);
  if (r && (r.expense || r.income)) tgSend_(chat, laporanTeks_(r));
}

// Q3: Telegram /b 12.50 nasi lemak  dan  /resit (gambar)
var MAKAN_RE_ = /nasi|mee|mi goreng|roti canai|roti|teh|kopi|makan|lunch|dinner|sarapan|breakfast|tengah hari|minum|kuih|burger|ayam (?:goreng|gepuk|penyet)|satay|bihun|laksa|kfc|mcd|starbucks|zus|tealive|grabfood|foodpanda/i;
var MINYAK_RE_ = /petrol|minyak kereta|ron ?9|diesel|\btol\b|parking/i;
function tgTekaKat_(note) {
  var n = String(note || '').toLowerCase().trim(), cats = {};
  modRows_('kategori').forEach(function (k) { if (k.kind !== 'Pendapatan') cats[k.name] = 1; });
  if (n) {
    var hist = modRows_('belanja').filter(function (t) { return txType_(t) === 'Perbelanjaan' && String(t.note || '').toLowerCase().trim() === n && cats[t.category]; });
    if (hist.length) return hist[hist.length - 1].category;
  }
  var g = MAKAN_RE_.test(n) ? 'Makan Luar' : MINYAK_RE_.test(n) ? (cats['Minyak & Tol'] ? 'Minyak & Tol' : 'Kenderaan') : guessCategory_(n);
  return cats[g] ? g : (cats['Lain-lain'] ? 'Lain-lain' : Object.keys(cats)[0] || 'Lain-lain');
}
function tgKatButtons_(txId, current) {
  var cats = modRows_('kategori').filter(function (k) { return k.kind !== 'Pendapatan' && ['Bil', 'Ansuran & Hutang', 'Simpanan', 'Pelarasan'].indexOf(k.name) < 0; })
    .sort(function (a, b) { return (Number(a.order) || 99) - (Number(b.order) || 99); });
  var rows = [], row = [];
  cats.slice(0, 12).forEach(function (k, i) {
    if (k.name === current) return;
    row.push({ text: (k.icon ? k.icon + ' ' : '') + k.name, callback_data: 'bc:' + txId + ':' + cats.indexOf(k) });
    if (row.length === 3) { rows.push(row); row = []; }
  });
  if (row.length) rows.push(row);
  rows.push([{ text: '🗑️ Batal rekod', callback_data: 'bx:' + txId }]);
  return rows;
}
// Jumlah dalam mesej biasa. "1,200" ialah seribu dua ratus, "12,50" ialah dua belas ringgit lima puluh sen.
var TG_NUM_ = '(?:\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)(?![\\d.,]*\\d)';
var TG_UNIT_ = /^(?:am|pm|pg|ptg|pagi|petang|tengah ?hari|malam|jam|minit|hari|hb|minggu|bulan|tahun|jan|feb|mac|mar|apr|mei|may|jun|jul|ogo|aug|sep|okt|oct|nov|dis|dec|januari|februari|april|julai|ogos|september|oktober|november|disember|km|kg|g|gram|ml|l|liter|ekor|biji|pek|paket|peket|botol|tin|kotak|keping|helai|orang|batang|bungkus|ikat|papan|gelas|cawan|pinggan|set|unit|org|kali|x|%)(?![a-z])/i;
var TG_BUKAN_BELANJA_ = /\b(?:gaji|elaun|bonus|pendapatan|pindah(?:kan)?|transfer|simpanan)\b/i;
function tgNilai_(x) { return r2_(Number(/,\d{3}/.test(x) ? x.replace(/,/g, '') : x.replace(',', '.'))); }
// "12.50 nasi lemak", "rm5 parking", "nasi lemak 12.50" -> { amt, note, pasti }. null jika bukan belanja.
// pasti = false: ada kemungkinan nombor itu bukan harga, jadi bot bertanya dahulu.
function tgJumlah_(s) {
  var t = String(s || '').trim();
  if (!t || t.length > 120 || /\n/.test(t)) return null;
  var m = t.match(new RegExp('^(rm\\s*)?(' + TG_NUM_ + ')(\\s*(?:ringgit|rm)(?![a-z]))?(?:\\s+(.*))?$', 'i')), akhir = false, rm, num, note;
  // "99 speedmart 45.20", "7 eleven rm8": nombor di hadapan ialah nama kedai, harga di belakang
  if (m && !m[1] && !m[3] && !/[.,]/.test(m[2]) && new RegExp('\\s(?:rm\\s*' + TG_NUM_ + '|\\d+[.,]\\d{2})$', 'i').test(m[4] || '')) m = null;
  if (m) { rm = !!(m[1] || m[3]); num = m[2]; note = (m[4] || '').trim(); }
  else {
    m = t.match(new RegExp('^(.*?\\S)\\s+(rm\\s*)?(' + TG_NUM_ + ')(\\s*(?:ringgit|rm))?$', 'i'));
    if (!m) return null;
    akhir = true; note = m[1].trim(); rm = !!(m[2] || m[4]); num = m[3];
  }
  var sen = /[.,]\d{1,2}$/.test(num), amt = tgNilai_(num);
  if (!(amt > 0) || amt > 100000 || (!sen && /^0/.test(num))) return null;
  if (!rm && !akhir && TG_UNIT_.test(note)) return null;                          // 10 pagi klinik, 2 ekor ayam
  if (!rm && akhir && /(?:pukul|jam|bilik|nombor|no\.?|tingkat|lot|unit|bab|tarikh|pada|darjah|tahun)$/i.test(note)) return null;   // jumpa ali pukul 5
  if (!rm && !sen && (!/[a-z]/i.test(note) || akhir && amt >= 1900 && amt <= 2100)) return null;
  if (TG_BUKAN_BELANJA_.test(note)) return null;
  return { amt: amt, note: str_(note.replace(/\s+/g, ' '), 120), pasti: !!note && amt <= 500 && (rm || sen || !akhir) && !/rm\s*\d|\d[.,]\d{2}(?!\d)/i.test(note) };
}
// Belanja sama jumlah yang sudah ada, contohnya daripada notifikasi bank
function tgSama_(who, amt, dkey, hari) {
  var dari = addDays_(dkey, -hari), hingga = addDays_(dkey, hari);
  return modRows_('belanja').filter(function (t) { return txType_(t) === 'Perbelanjaan' && r2_(t.amount) === r2_(amt) && t.date >= dari && t.date <= hingga && (!t.who || t.who === who); }).pop() || null;
}
function tgBelanja_(chatId, who, arg, inGroup) {
  if (inGroup) return tgSend_(chatId, 'Untuk merekod belanja, guna sembang peribadi dengan bot.');
  var m = String(arg || '').match(new RegExp('(?:rm\\s*)?(' + TG_NUM_ + ')', 'i'));
  if (!m) return tgSend_(chatId, 'Contoh: /b 12.50 nasi lemak');
  var amt = tgNilai_(m[1]), note = str_(String(arg).replace(m[0], '').replace(/\s+/g, ' ').trim(), 120);
  if (!(amt > 0) || amt > 100000) return tgSend_(chatId, 'Jumlah tidak sah. Contoh: /b 12.50 nasi lemak');
  return tgRekod_(chatId, who, amt, note);
}
function tgRekod_(chatId, who, amt, note) {
  var cat = tgTekaKat_(note), acc = defaultAccount_(who), accName = (modFindObj_('akaun', acc) || {}).name || '', sama = tgSama_(who, amt, todayKey_(), 0);
  var r = txnSave({ type: 'Perbelanjaan', amount: amt, category: cat, note: note || cat, date: todayKey_(), account: acc, who: who });
  if (!r || r.success === false) return tgSend_(chatId, 'Gagal merekod: ' + (r && r.message || ''));
  return tgApi_('sendMessage', { chat_id: chatId, text: '✅ RM ' + amt.toFixed(2) + ' · ' + cat + (note ? ' · ' + note : '') + (accName ? ' · ' + accName : '') +
    (sama ? '\n⚠️ Hari ini sudah ada RM ' + amt.toFixed(2) + ' · ' + (sama.note || sama.category) + '. Jika sama, tekan Batal rekod.' : '') + '\nKategori salah? Tekan untuk tukar:',
    reply_markup: { inline_keyboard: tgKatButtons_(r.id, cat) } });
}
// Tawaran yang direkod hanya selepas butang ditekan (callback rr / ra / rn)
function tgTawar_(chatId, who, o, tajuk) {
  var key = Utilities.getUuid().replace(/-/g, '').substring(0, 12), cat = tgTekaKat_(o.note), hari = o.date || todayKey_();
  var sama = tgSama_(who, o.total, hari, 2), lampir = !!(sama && o.url && !sama.receipt);
  CacheService.getScriptCache().put('rs:' + key, JSON.stringify({ total: o.total, store: str_(o.note, 60), date: hari, cat: cat, url: o.url || '', who: who, sama: lampir ? sama.id : '' }), 21600);
  var kb = [[{ text: sama ? '➕ Rekod baharu' : '✅ Rekod', callback_data: 'rr:' + key }, { text: 'Batal', callback_data: 'rn:' + key }]];
  if (lampir) kb.unshift([{ text: '📎 Lampir pada rekod itu', callback_data: 'ra:' + key }]);
  return tgApi_('sendMessage', { chat_id: chatId, text: tajuk + '\nRM ' + o.total.toFixed(2) + ' · ' + (o.date ? fmt_(parseDateKey_(o.date), 'dd/MM/yyyy') : 'hari ini') + ' · ' + cat +
    (sama ? '\n⚠️ Jumlah sama sudah direkod pada ' + fmt_(parseDateKey_(sama.date), 'dd/MM') + ': ' + (sama.note || sama.category) + '.' : '\nBetul?'),
    reply_markup: { inline_keyboard: kb } });
}
// Mesej biasa dalam sembang peribadi, tanpa arahan
function tgBebas_(chatId, who, text) {
  var j = tgJumlah_(text);
  if (j && j.pasti) return tgRekod_(chatId, who, j.amt, j.note);
  if (j) return tgTawar_(chatId, who, { total: j.amt, note: j.note }, '💬 ' + (j.note || 'Belanja') + '\nRekod sebagai belanja?');
  return tgSend_(chatId, 'Saya tidak faham mesej itu. Cuba:\n' +
    '12.50 nasi lemak - rekod belanja\nbeli susu, roti - senarai beli\ntugas buang sampah esok - tugasan\nHantar gambar resit - rekod belanja\n\nSemua arahan: /bantuan');
}
// Gambar resit. kap: kapsyen biasa ("45.90 Lotus's" atau "Lotus's"); jumlah dalam kapsyen mengatasi bacaan gambar.
// arahan = true apabila pengguna menaip /resit sendiri
function tgResit_(chatId, who, inGroup, kap, arahan) {
  if (inGroup) return tgSend_(chatId, 'Untuk merekod resit, hantar gambar dalam sembang peribadi dengan bot.');
  if (!TG_PHOTO_ || !TG_PHOTO_.length) return tgSend_(chatId, 'Hantar gambar resit ke sini. Kapsyen tidak diperlukan.');
  var j = tgJumlah_(kap), nota = j ? j.note : str_(String(kap || '').replace(/\s+/g, ' ').trim(), 60);
  try {
    var ph = TG_PHOTO_[TG_PHOTO_.length - 1], f = tgApi_('getFile', { file_id: ph.file_id });
    if (!f.ok) throw new Error(f.description || 'getFile');
    var blob = tgFetch_('/file/bot', '/' + f.result.file_path).getBlob(), r = {};
    try { r = parseReceipt_(ocrImage_(Utilities.base64Encode(blob.getBytes()), 'image/jpeg')); } catch (eO) { if (!j) throw eO; }
    var total = j ? j.amt : Number(r.total) || 0, kedai = nota || r.store || '', url = '';
    // Gambar tanpa arahan yang tiada jumlah mungkin bukan resit: jangan simpan dalam Drive
    if (total > 0 || arahan) {
      try { url = receiptFolder_().createFile(Utilities.newBlob(blob.getBytes(), 'image/jpeg', 'Resit ' + (r.date || todayKey_()) + ' ' + str_(kedai, 40).replace(/[\\\/:*?"<>|]/g, '_') + '.jpg')).getUrl(); } catch (e) {}
    }
    if (!(total > 0)) return tgSend_(chatId, '🧾 Jumlah resit tidak dapat dibaca.' + (url ? ' Gambar disimpan dalam Drive.' : '') + '\nJika ini resit, hantar semula dengan jumlah sebagai kapsyen, contohnya: 45.90 ' + (kedai || 'kedai'));
    return tgTawar_(chatId, who, { total: total, note: kedai, date: r.date || '', url: url }, '🧾 ' + (kedai || 'Resit'));
  } catch (e2) {
    return tgSend_(chatId, 'Gambar tidak dapat dibaca. Hantar semula, atau taip jumlahnya, contohnya: 45.90 ' + (nota || 'kedai'));
  }
}

// ==========================================
// TUGASAN: ulangan fleksibel, giliran, sejarah, langkau, langkah, kos
// ==========================================
var TGS_HARI_ = ['', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu', 'Ahad'];
function tgsNextDay_(days, from) {
  var set = String(days || '').split(',').map(Number), d = from;
  for (var i = 0; i < 8; i++) {
    d = addDays_(d, 1);
    var wd = parseDateKey_(d).getDay() || 7;   // 1 = Isnin ... 7 = Ahad
    if (set.indexOf(wd) > -1) return d;
  }
  return addDays_(from, 7);
}
function tgsNext_(o, from) {
  var n = Math.max(1, Number(o.every) || 1), anc = o.anchor === '' ? Number(from.substring(8, 10)) : o.anchor, d = from;
  if (o.repeat === 'Harian') return addDays_(from, n);
  if (o.repeat === 'Mingguan') return addDays_(from, 7 * n);
  if (o.repeat === 'Hari tertentu') return tgsNextDay_(o.days, from);
  for (var i = 0; i < n; i++) d = addCycle_(d, o.repeat === 'Tahunan' ? 'Tahunan' : 'Bulanan', anc);
  return d;
}
function tgsHist_(o, dkey, skip) {
  var h = String(o.hist || '').split(';').filter(Boolean);
  h.push(dkey + '|' + (CURRENT_WHO_ || '') + (skip ? '|s' : ''));
  o.hist = h.slice(-10).join(';');
}
// Siap (atau langkau) satu kitaran. Bergilir: giliran bertukar apabila siap, kekal apabila dilangkau.
function tgsMaju_(o, dkey, skip) {
  tgsHist_(o, dkey, skip);
  if (!skip) { o.lastDone = dkey; o.doneBy = CURRENT_WHO_ || ''; if (o.owner === 'Bergilir') o.turn = (CURRENT_WHO_ || o.turn) === 'Isteri' ? 'Suami' : 'Isteri'; }   // orang lain mendapat giliran seterusnya
  if (!o.repeat || o.repeat === 'Sekali') { if (!skip) o.status = 'completed'; return; }
  if (o.due) fixAnchor_(o, 'due');
  if (o.anchor === '') o.anchor = Number((o.due || dkey).substring(8, 10));
  var base = o.due || dkey, next = tgsNext_(o, base), n = 0;
  var floor = skip ? base : dkey;
  while (next <= floor && n++ < 400) next = tgsNext_(o, next);
  o.due = next; o.status = 'pending';
}
function tugasLangkau(id) {
  return write_(function () {
    var sh = getSheet_(modCfg_('tugasan')), row = findRow_(sh, id);
    if (!row) throw new Error('Tugasan tidak dijumpai.');
    var o = modFindObj_('tugasan', id);
    if (!o.repeat || o.repeat === 'Sekali') throw new Error('Hanya tugasan berulang boleh dilangkau.');
    tgsMaju_(o, todayKey_(), true);
    modWriteObj_('tugasan', row, o);
    return { success: true, due: o.due };
  });
}
// Langkah: tanda / nyahtanda baris ke-i
function tugasLangkah(id, i) {
  return write_(function () {
    var sh = getSheet_(modCfg_('tugasan')), row = findRow_(sh, id);
    if (!row) throw new Error('Tugasan tidak dijumpai.');
    var o = modFindObj_('tugasan', id), L = String(o.steps || '').split('\n').filter(function (x) { return x.trim(); });
    i = Number(i);
    if (!(i >= 0 && i < L.length)) throw new Error('Langkah tidak dijumpai.');
    var t = L[i].trim();
    L[i] = /^✓/.test(t) ? t.replace(/^✓\s*/, '') : '✓ ' + t;
    o.steps = L.join('\n');
    modWriteObj_('tugasan', row, o);
    return { success: true, steps: o.steps };
  });
}
// Q9: siap dengan kos sebenar -> belanja (wang tabung digunakan dahulu jika ada)
function tugasSiap(id, p) {
  return write_(function () {
    p = p || {};
    var sh = getSheet_(modCfg_('tugasan')), row = findRow_(sh, id);
    if (!row) throw new Error('Tugasan tidak dijumpai.');
    var o = modFindObj_('tugasan', id), prev = JSON.parse(JSON.stringify(o));
    var dkey = p.date ? normDate_(p.date, tz_()) : todayKey_(); parseDateKey_(dkey);
    var cost = p.cost === '' || p.cost == null ? 0 : Number(p.cost);
    if (!isFinite(cost) || cost < 0) throw new Error('Kos tidak sah.');
    var cats = EXP_CATS_.slice();
    try { modRows_('kategori').forEach(function (k) { if (k.name) cats.push(k.name); }); } catch (eC) {}
    var cat = cats.indexOf(p.category) > -1 ? p.category : (cats.indexOf('Rumah') > -1 ? 'Rumah' : 'Lain-lain');
    var fromGoal = 0;
    if (cost > 0 && o.goalId) {
      var g = tabungState_(null).filter(function (x) { return x.id === o.goalId; })[0];
      fromGoal = g ? r2_(Math.min(cost, Math.max(0, g.total))) : 0;
      if (fromGoal > 0) {
        var rk = tabungKeluar(o.goalId, { amount: fromGoal, date: dkey, mode: 'belanja', category: cat, note: o.title });
        if (rk && rk.success === false) throw new Error(rk.message || 'Gagal mengeluarkan dari tabung.');
      }
    }
    var rest = r2_(cost - fromGoal);
    if (rest > 0) modInsert_('belanja', { date: dkey, amount: rest, category: cat, note: o.title, type: 'Perbelanjaan', pocket: 'Bersama', who: CURRENT_WHO_,
                                          account: p.account || defaultAccount_(CURRENT_WHO_), ref: 'TUGAS:' + id + ':' + dkey });
    tgsMaju_(o, dkey, false);
    modWriteObj_('tugasan', row, o);
    if (!tgsOfis_(o)) tgFeed_('taskDone', o.title + (o.doneBy ? ' (' + o.doneBy + ')' : ''));
    return { success: true, due: o.due || '', fromGoal: fromGoal, rest: rest, prev: prev };
  });
}
function tugasTabung(id) {
  return write_(function () {
    var sh = getSheet_(modCfg_('tugasan')), row = findRow_(sh, id);
    if (!row) throw new Error('Tugasan tidak dijumpai.');
    var o = modFindObj_('tugasan', id);
    if (o.goalId && modFindObj_('tabung', o.goalId)) return { success: true, goalId: o.goalId, existed: true };
    if (!(Number(o.cost) > 0)) throw new Error('Isi anggaran kos dahulu.');
    var owner = o.owner === 'Suami' || o.owner === 'Isteri' ? o.owner : 'Bersama', acc = '';
    try { var sv = modRows_('akaun').filter(function (a) { return a.kind === 'Simpanan' && (owner === 'Bersama' || a.owner === owner); }); if (sv.length === 1) acc = sv[0].id; } catch (e) {}
    o.goalId = modInsert_('tabung', { title: str_('🛠️ ' + o.title, 80), target: r2_(Number(o.cost)), saved: 0, targetDate: o.due || '', note: 'Dari Tugasan', monthly: '', owner: owner, account: acc });
    modWriteObj_('tugasan', row, o);
    return { success: true, goalId: o.goalId, needAccount: !acc };
  });
}
// Q6: templat rutin rumah
var TGS_TEMPLAT_ = [
  { t: 'Buang sampah', r: 'Hari tertentu', d: '1,4' }, { t: 'Basuh pinggan', r: 'Harian' }, { t: 'Sapu lantai', r: 'Harian' },
  { t: 'Basuh & jemur baju', r: 'Hari tertentu', d: '3,6' }, { t: 'Mop lantai', r: 'Mingguan' }, { t: 'Cuci tandas', r: 'Mingguan' },
  { t: 'Tukar cadar & sarung bantal', r: 'Mingguan', e: 2 }, { t: 'Lap habuk perabot', r: 'Mingguan' }, { t: 'Siram pokok', r: 'Hari tertentu', d: '2,5,7' },
  { t: 'Bersih kipas siling', r: 'Bulanan' }, { t: 'Cuci peti ais', r: 'Bulanan' }, { t: 'Bersih dapur gas & hud', r: 'Bulanan' },
  { t: 'Cuci tingkap & langsir', r: 'Bulanan', e: 3 }, { t: 'Bersih longkang & bumbung', r: 'Bulanan', e: 6 }
];
function tugasTemplat() { return api_(function () { return { success: true, list: TGS_TEMPLAT_, hari: TGS_HARI_ }; }); }
function tugasTambahBanyak(list) {
  return write_(function () {
    list = (list || []).slice(0, 30);
    var ids = [];
    list.forEach(function (x) {
      ids.push(modInsert_('tugasan', { title: str_(x.title, 100), owner: ['Suami', 'Isteri', 'Bersama', 'Bergilir'].indexOf(x.owner) > -1 ? x.owner : 'Bersama',
        repeat: x.repeat, every: x.every || '', days: x.days || '', due: x.due || '', category: 'Kerja rumah', status: 'pending', remind: 0 }));
    });
    tgFeed_('taskAdd', ids.length + ' tugasan rutin');
    return { success: true, n: ids.length };
  });
}

// Q8: /tugas "mop lantai untuk isteri setiap sabtu"
var TGS_HARI_RE_ = { isnin: 1, selasa: 2, rabu: 3, khamis: 4, jumaat: 5, sabtu: 6, ahad: 7 };
function tgsParse_(s) {
  var o = { owner: '', repeat: 'Sekali', every: '', days: '' }, t = ' ' + s + ' ';
  var m = t.match(/\s(?:untuk|utk|kpd|kepada)\s+(suami|isteri|bersama|semua|bergilir|giliran)(?=\s)/i);
  if (m) { var w = m[1].toLowerCase(); o.owner = w === 'semua' ? 'Bersama' : w === 'giliran' ? 'Bergilir' : w.charAt(0).toUpperCase() + w.slice(1); t = t.replace(m[0], ' '); }
  m = t.match(/\s(?:setiap|tiap)\s+((?:(?:isnin|selasa|rabu|khamis|jumaat|sabtu|ahad)(?:\s*(?:,|dan|&)\s*)?)+)(?=\s)/i);
  if (m) {
    var ds = m[1].toLowerCase().match(/isnin|selasa|rabu|khamis|jumaat|sabtu|ahad/g).map(function (x) { return TGS_HARI_RE_[x]; });
    o.repeat = 'Hari tertentu'; o.days = ds.join(','); t = t.replace(m[0], ' ');
  } else {
    m = t.match(/\s(?:setiap|tiap)\s+(?:(\d{1,2})\s+)?(hari|minggu|bulan|tahun)(?=\s)/i);
    if (m) { o.repeat = { hari: 'Harian', minggu: 'Mingguan', bulan: 'Bulanan', tahun: 'Tahunan' }[m[2].toLowerCase()]; if (Number(m[1]) >= 2) o.every = Number(m[1]); t = t.replace(m[0], ' '); }
  }
  var p = tgParseDue_(t.replace(/\s+/g, ' ').trim());
  o.title = p.title; o.due = p.due;
  if (!o.due && o.repeat !== 'Sekali' && o.repeat !== 'Hari tertentu') o.due = todayKey_();
  return o;
}
function tgsFor_(r, who) { return r.owner === who || r.owner === 'Bersama' || (r.owner === 'Bergilir' && (!r.turn || r.turn === who)); }
// Kerja ofis: hal orang itu sendiri, jadi tidak masuk group keluarga (suapan, ringkasan, /tugasan dalam group)
var TGS_OFIS_ = 'Kerja ofis';
function tgsOfis_(o) { return !!o && o.category === TGS_OFIS_; }
// Hari bekerja ikut negeri dalam Kalendar: Kedah, Kelantan dan Terengganu berehat Jumaat & Sabtu, yang lain Sabtu & Ahad. Cuti umum dikecualikan.
function hariKerja_(dkey) {
  var d = parseDateKey_(dkey), wd = d.getDay();
  if (wd === 6 || wd === (['KDH', 'KTN', 'TRG'].indexOf(cutiKod_()) > -1 ? 5 : 0)) return false;
  try { return !cutiUmum_(d, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)).length; }
  catch (e) { console.error('hariKerja', e); return true; }   // kalendar cuti gagal: lebih baik ingatkan daripada senyap
}
function kerjaJam_(who) { return prop_('KERJA_JAM_' + who.toUpperCase()) || '08:00'; }
// Pagi hari bekerja: semua kerja ofis yang belum siap, termasuk yang tiada tarikh. Dihantar dalam 3 jam selepas masa pilihan sahaja.
function kerjaPagiTick_() {
  var P = PropertiesService.getScriptProperties(), today = todayKey_(), now = fmt_(new Date(), 'HH:mm');
  PIN_WHO_.forEach(function (w) {
    var chat = prop_('TG_CHAT_' + w.toUpperCase()), at = kerjaJam_(w), sent = 'KERJA_SENT_' + w.toUpperCase();
    if (!chat || at === 'off' || now < at || Number(now.substring(0, 2)) >= Number(at.substring(0, 2)) + 3 || P.getProperty(sent) === today) return;
    P.setProperty(sent, today);
    if (!hariKerja_(today)) return;
    var v = tgTugasView_(w, 'kerja');
    if (!v.kb) return;
    try { tgSend_(chat, '☀️ ' + v.text, v.kb); } catch (e) { console.error('kerja', e); }
  });
}
// Q8: peringatan 8 malam bagi tugasan hari ini / lewat yang belum siap
function tugasMalamTick_() {
  var P = PropertiesService.getScriptProperties(), today = todayKey_();
  if (P.getProperty('TGS_MALAM') === today || Number(fmt_(new Date(), 'H')) < 20) return;
  P.setProperty('TGS_MALAM', today);
  var rows = modRows_('tugasan').filter(function (r) { return r.status !== 'completed' && r.due && r.due <= today; });
  ['Suami', 'Isteri'].forEach(function (w) {
    var chat = prop_(w === 'Suami' ? 'TG_CHAT_SUAMI' : 'TG_CHAT_ISTERI');
    var mine = rows.filter(function (r) { return tgsFor_(r, w); });
    if (!chat || !mine.length || !tgOn_(w, 'malam')) return;
    var kb = mine.slice(0, 15).map(function (r) {
      var b = [{ text: '☐ ' + r.title + (r.due < today ? ' (lewat)' : ''), callback_data: 'td:' + r.id }];
      if (r.repeat && r.repeat !== 'Sekali') b.push({ text: '⏭', callback_data: 'tk:' + r.id });
      return b;
    });
    try { tgSend_(chat, '🌙 ' + mine.length + ' tugasan hari ini belum ditanda siap. Tekan yang sudah siap, atau ⏭ untuk langkau:', kb); } catch (e) { console.error('malam', e); }
  });
}

// ==========================================
// HARI INI: satu panggilan (Q5), tunda (Q3), menu hari ini (Q7)
// ==========================================
function hiTundaGet_(who) {
  var P = PropertiesService.getScriptProperties(), k = 'HI_TUNDA_' + (who === 'Isteri' ? 'Isteri' : 'Suami'), o = {};
  try { o = JSON.parse(P.getProperty(k) || '{}') || {}; } catch (e) { o = {}; }
  var today = todayKey_(), out = {}, ch = false;
  Object.keys(o).forEach(function (x) { if (o[x] > today) out[x] = o[x]; else ch = true; });
  if (ch) P.setProperty(k, JSON.stringify(out));
  return out;
}
function hiTunda(key, batal) {
  return api_(function () {
    key = str_(key, 80);
    if (!/^[a-z]+:[A-Za-z0-9_]*:[A-Za-z]*$/.test(key)) throw new Error('Kunci tidak sah.');
    var P = PropertiesService.getScriptProperties(), k = 'HI_TUNDA_' + (CURRENT_WHO_ === 'Isteri' ? 'Isteri' : 'Suami');
    var o = hiTundaGet_(CURRENT_WHO_);
    if (batal) delete o[key]; else o[key] = addDays_(todayKey_(), 1);
    var ks = Object.keys(o); if (ks.length > 60) ks.slice(0, ks.length - 60).forEach(function (x) { delete o[x]; });
    P.setProperty(k, JSON.stringify(o));
    return { success: true, tunda: o };
  });
}
function menuHariIni_(today) {
  var day = DAYS_MY_[(parseDateKey_(today).getDay() + 6) % 7];
  var rows = modRows_('menu').filter(function (m) { return m.day === day; });
  if (!rows.length) return { day: day, rows: [] };
  var dapur = modRows_('dapur').filter(function (i) { return i.kind !== 'Sekali'; });
  var stock = dapur.filter(function (i) { return i.status !== 'Habis'; }).map(function (i) { return i.name.toLowerCase(); });
  var shop = dkBeli_(dkRows_()).map(function (i) { return i.name.toLowerCase(); });
  var res = {}; modRows_('resepi').forEach(function (r) { res[r.id] = r; });
  return { day: day, rows: rows.sort(function (a, b) { return a.meal === b.meal ? 0 : a.meal === 'Tengah Hari' ? -1 : 1; }).map(function (m) {
    var r = m.recipeId && res[m.recipeId], ings = splitList_(m.ingredients || (r ? r.ingredients : ''));
    var missing = ings.filter(function (i) { return !inStock_(i, stock); });
    return { id: m.id, meal: m.meal, dish: m.dish, recipeId: r ? r.id : '', recipeTitle: r ? r.title : '',
             missing: missing, inList: missing.filter(function (i) { return inStock_(i, shop); }), n: ings.length };
  }) };
}
// Data semua halaman dalam satu larian: setiap sheet dibaca sekali sahaja (ROWS_CACHE_) dan kos memulakan larian dibayar sekali.
// minta: [[nama fungsi, [hujah]], ...]. Hanya fungsi bacaan dalam PUKAL_ dilayan. Bahagian yang gagal ditinggalkan; app
// akan memintanya sendiri apabila halaman itu dibuka.
var PUKAL_ = {};
('modList sekolahData kesihatanData kenderaanData rmData rdData dokData wlData jalanData cukaiData laporanTahun fetchLog ' +
 'resepiData laukData dapurRekod').split(' ').forEach(function (n) { PUKAL_[n] = true; });
function pukalData(minta) {
  return api_(function () {
    var mula = Date.now(), out = [];
    (Array.isArray(minta) ? minta : []).slice(0, 30).forEach(function (x) {
      var n = String((x || [])[0] || ''), a = Array.isArray((x || [])[1]) ? x[1] : [];
      if (PUKAL_[n] !== true || Date.now() - mula > 25000) return;
      try { var r = globalThis[n].apply(null, a); if (r && r.success) out.push({ n: n, a: a, r: r }); } catch (e) { console.error('pukal ' + n, e); }
    });
    return { success: true, data: out };
  });
}
function hariIniData() {
  return api_(function () {
    var who = CURRENT_WHO_ || 'Suami', today = todayKey_(), out = { success: true, today: today };
    // Tiada kunci luar: setiap rekod automatik (gaji, auto-debit, berulang) mengambil kuncinya sendiri dan menyemak
    // semula sebelum menulis. Di luar kunci, setiap sheet dibaca sekali sahaja (ROWS_CACHE_).
    try { out.kew = bajetPenuh_(who); } catch (eK) { out.kew = null; console.error('hi kew', eK); }
    var d = dashboardData_(); out.tarikh = d.tarikhAll; delete d.tarikhAll; out.dash = d;
    selepasTulis_();
    out.tugasan = modRows_('tugasan');
    try { var z = prop_('SOLAT_ZONE'); out.solat = solatPayload_(z); } catch (eS) { out.solat = null; }
    out.menu = null;   // Menu Minggu dibuang (data lama kekal dalam sheet Menu_Mingguan)
    out.tunda = hiTundaGet_(who);
    out.sandaran = prop_('LAST_BACKUP').substring(0, 10);
    return out;
  });
}

// ==========================================
// KALENDAR: peringatan Telegram sebelum acara (Q6), /acara /esok /minggu (Q8)
// ==========================================
function acaraTick_() {
  var P = PropertiesService.getScriptProperties(), now = new Date(), last = Number(P.getProperty('ACARA_TICK') || 0);
  if (now.getTime() - last < 170000) return;   // setiap ~3 minit
  P.setProperty('ACARA_TICK', String(now.getTime()));
  var sent = {};
  try { sent = JSON.parse(P.getProperty('ACARA_SENT') || '{}') || {}; } catch (e) { sent = {}; }
  Object.keys(sent).forEach(function (k) { if (sent[k] < now.getTime() - 3600000) delete sent[k]; });
  var end = new Date(now.getTime() + 26 * 3600000), evs = [];
  var add = function (list, src) { (list || []).forEach(function (e) { evs.push({ e: e, src: src }); }); };
  add(CalendarApp.getDefaultCalendar().getEvents(now, end), 'primary');
  var ic = getIsteriCal_(); if (ic) { try { add(ic.getEvents(now, end), 'isteri_cal'); } catch (eI) {} }
  var ch = false;
  evs.forEach(function (x) {
    var e = x.e, desc = e.getDescription(), m = acaraIngat_(desc), st = e.getStartTime(), allDay = e.isAllDayEvent(), when;
    if (allDay) {
      if (m == null || m === 0) return;
      when = m >= 1440 ? new Date(st.getFullYear(), st.getMonth(), st.getDate() - 1, 20, 0) : new Date(st.getFullYear(), st.getMonth(), st.getDate(), 7, 0);
    } else {
      if (m == null) m = 30;
      if (m === 0) return;
      when = new Date(st.getTime() - m * 60000);
    }
    if (now < when || now >= (allDay ? new Date(st.getTime() + 86400000) : st)) return;
    var key = e.getId() + '|' + st.getTime();
    if (sent[key]) return;
    sent[key] = st.getTime() + (allDay ? 86400000 : 0); ch = true;
    var owners = ownersFor_(e, x.src), lagi = Math.round((st - now) / 60000);
    var bila = allDay ? (fmt_(st, 'yyyy-MM-dd') === todayKey_() ? 'Hari ini' : 'Esok') : lagi >= 120 ? 'Dalam ' + Math.round(lagi / 60) + ' jam' : lagi >= 1 ? lagi + ' minit lagi' : 'Sekarang';
    var txt = '⏰ ' + bila + ': ' + e.getTitle() + '\n🕒 ' + (allDay ? 'Sepanjang hari' : fmt_(st, 'HH:mm') + '–' + fmt_(e.getEndTime(), 'HH:mm')) +
      (e.getLocation() ? '\n📍 ' + e.getLocation() : '') + (owners.length > 1 ? '\n👫 Suami & Isteri' : '');
    var chats = [];
    if (owners.length > 1 && prop_('TG_GROUP')) { if (owners.some(function (o) { return tgOn_(o, 'acara'); })) chats.push(prop_('TG_GROUP')); }
    else owners.forEach(function (o) { var c = prop_(o === 'Isteri' ? 'TG_CHAT_ISTERI' : 'TG_CHAT_SUAMI'); if (c && tgOn_(o, 'acara')) chats.push(c); });
    chats.forEach(function (c) { try { tgSend_(c, txt); } catch (eS) { console.error('acara ingat', eS); } });
  });
  if (ch || Object.keys(sent).length) P.setProperty('ACARA_SENT', JSON.stringify(sent));
}

var ACARA_HARI_ = { isnin: 1, selasa: 2, rabu: 3, khamis: 4, jumaat: 5, sabtu: 6, ahad: 0 };
var ACARA_BLN_ = { jan: 1, feb: 2, mac: 3, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, ogo: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, dis: 12, dec: 12 };
// "klinik anak esok 10pg" -> { title, date, start, end, allDay }
function tgAcaraParse_(s) {
  var t = ' ' + String(s || '').replace(/\s+/g, ' ') + ' ', today = todayKey_(), date = '', st = '', en = '';
  var cut = function (m) { t = t.replace(m[0], ' '); };
  var m = t.match(/\s(hari ini|harini|esok|besok|lusa)(?=\s)/i);
  if (m) { var w = m[1].toLowerCase(); date = addDays_(today, w === 'lusa' ? 2 : (w === 'esok' || w === 'besok') ? 1 : 0); cut(m); }
  if (!date && (m = t.match(/\s(?:hari\s+)?(isnin|selasa|rabu|khamis|jumaat|sabtu|ahad)(?:\s+(depan|ni|ini))?(?=\s)/i))) {
    var wd = ACARA_HARI_[m[1].toLowerCase()], cur = parseDateKey_(today).getDay(), dd = (wd - cur + 7) % 7;
    if (dd === 0 && !/ni|ini/i.test(m[2] || '')) dd = 7;
    date = addDays_(today, dd); cut(m);
  }
  if (!date && (m = t.match(/\s(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?(?=\s)/))) {
    var y = m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : today.substring(0, 4);
    date = y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    if (!m[3] && date < today) date = (Number(y) + 1) + date.substring(4);
    try { parseDateKey_(date); } catch (e) { date = ''; }
    cut(m);
  }
  if (!date && (m = t.match(/\s(\d{1,2})\s+(jan|feb|mac|mar|apr|mei|may|jun|jul|ogo|aug|sep|okt|oct|nov|dis|dec)[a-z]*(?:\s+(\d{4}))?(?=\s)/i))) {
    var y2 = m[3] || today.substring(0, 4);
    date = y2 + '-' + ('0' + ACARA_BLN_[m[2].toLowerCase().substring(0, 3)]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    if (!m[3] && date < today) date = (Number(y2) + 1) + date.substring(4);
    cut(m);
  }
  var hh = function (h, mi, suf) {
    h = Number(h); mi = Number(mi || 0); suf = String(suf || '').toLowerCase();
    if (/^(pg|pagi|am)$/.test(suf) && h === 12) h = 0;
    if (/^(ptg|petang|pm|mlm|malam)$/.test(suf) && h < 12) h += 12;
    if (/^(tgh|tengahari|tengah hari)$/.test(suf) && h < 11) h += 12;
    if (/^(mlm|malam)$/.test(suf) && h === 24) h = 0;
    return ('0' + Math.min(23, h)).slice(-2) + ':' + ('0' + Math.min(59, mi)).slice(-2);
  };
  var SUF = '(pg|pagi|am|tgh|tengahari|tengah hari|ptg|petang|pm|mlm|malam)';
  m = t.match(new RegExp('\\s(?:jam|pukul|pkl)?\\s*(\\d{1,2})(?:[:.](\\d{2}))?\\s*' + SUF + '?\\s*(?:-|–|hingga|sampai)\\s*(\\d{1,2})(?:[:.](\\d{2}))?\\s*' + SUF + '(?=\\s)', 'i'));
  if (m) { st = hh(m[1], m[2], m[3] || m[6]); en = hh(m[4], m[5], m[6]); cut(m); }
  else if ((m = t.match(new RegExp('\\s(?:jam|pukul|pkl)?\\s*(\\d{1,2})(?:[:.](\\d{2}))?\\s*' + SUF + '(?=\\s)', 'i'))) ||
           (m = t.match(/\s(?:jam|pukul|pkl)\s*(\d{1,2})(?:[:.](\d{2}))?(?=\s)/i)) || (m = t.match(/\s(\d{1,2})[:.](\d{2})(?=\s)/))) {
    st = hh(m[1], m[2], m[3]); cut(m);
  }
  if (st && !en) { var p2 = st.split(':'); en = ('0' + Math.min(23, Number(p2[0]) + 1)).slice(-2) + ':' + p2[1]; if (en <= st) en = '23:59'; }
  if (st && en <= st) en = '23:59';
  if (!date) date = st && st < fmt_(new Date(), 'HH:mm') ? addDays_(today, 1) : today;
  var title = t.replace(/\s+(pada|di|at|on)\s*$/i, '').replace(/\s+/g, ' ').trim();
  return { title: title, date: date, start: st, end: en, allDay: !st };
}
function tgAcara_(chatId, who, arg, inGroup) {
  if (!arg) return tgSend_(chatId, 'Contoh: /acara klinik anak esok 10pg\n/acara kenduri keluarga sabtu 12tgh-3ptg\n/acara cuti sekolah 21/3');
  var p = tgAcaraParse_(arg);
  if (!p.title) return tgSend_(chatId, 'Tajuk acara kosong. Contoh: /acara klinik anak esok 10pg');
  var r = addSharedEvent({ title: smartCase_(p.title), startDate: p.date, endDate: p.date, startTime: p.start, endTime: p.end, isAllDay: p.allDay,
                           targetCal: inGroup ? 'semua' : who.toLowerCase(), remind: p.allDay ? '' : 30, viaTg: true });
  if (!r || r.success === false) return tgSend_(chatId, 'Gagal: ' + (r && r.message || ''));
  var key = Utilities.getUuid().replace(/-/g, '').substring(0, 10);
  CacheService.getScriptCache().put('ac:' + key, JSON.stringify({ id: r.id, date: p.date, title: smartCase_(p.title), cal: r.cal || 'primary' }), 21600);
  var bila = fmt_(parseDateKey_(p.date), 'EEE dd/MM/yyyy') + (p.allDay ? ' (sepanjang hari)' : ' ' + p.start + '–' + p.end);
  return tgApi_('sendMessage', { chat_id: chatId, text: '📅 Acara ditambah: ' + smartCase_(p.title) + '\n🕒 ' + bila + '\n👤 ' + (inGroup ? 'Suami & Isteri' : who) + (p.allDay ? '' : '\n⏰ Peringatan 30 minit sebelum') + '\nTukar pemilik:',
    reply_markup: { inline_keyboard: [[{ text: '👨 Suami', callback_data: 'ao:' + key + ':suami' }, { text: '👩 Isteri', callback_data: 'ao:' + key + ':isteri' }, { text: '👫 Bersama', callback_data: 'ao:' + key + ':semua' }],
                                      [{ text: '🗑️ Padam', callback_data: 'ax:' + key }]] } });
}
function tgSenaraiAcara_(chatId, who, inGroup, days) {
  var today = parseDateKey_(todayKey_()), s = days === 1 ? new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1) : today;
  var e = new Date(s.getFullYear(), s.getMonth(), s.getDate() + (days === 1 ? 1 : days));
  var r = eventsBetween_('semua', s, e), by = {}, ids = {};
  r.events.forEach(function (ev) {
    if (!inGroup && ev.owner !== who) return;
    var k = ev.id + '|' + ev.dateKey + '|' + ev.startTimeRaw; if (ids[k]) { ids[k].both = true; return; }
    var o = { t: ev.title, time: ev.isAllDay ? 'Sepanjang hari' : ev.startTime + (ev.endTime ? '–' + ev.endTime : ''), loc: ev.location, who: ev.owner, both: String(ev.owners).indexOf(',') > -1 };
    ids[k] = o; (by[ev.dateKey] = by[ev.dateKey] || []).push(o);
  });
  var cuti = {}; try { cutiUmum_(s, e).forEach(function (c) { cuti[c.date] = (cuti[c.date] ? cuti[c.date] + ' · ' : '') + c.name; }); } catch (eC) {}
  var keys = Object.keys(by).concat(Object.keys(cuti)).filter(function (k, i, a) { return a.indexOf(k) === i; }).sort();
  var head = days === 1 ? '📅 Esok, ' + fmt_(s, 'EEE dd/MM') : '📅 7 hari akan datang';
  if (!keys.length) return tgSend_(chatId, head + '\nTiada acara' + (inGroup ? '.' : ' untuk ' + who + '.'));
  var L = [head];
  keys.forEach(function (k) {
    if (days !== 1) L.push('', '▪️ ' + fmt_(parseDateKey_(k), 'EEE dd/MM'));
    if (cuti[k]) L.push('🎉 Cuti umum: ' + cuti[k]);
    (by[k] || []).sort(function (a, b) { return a.time < b.time ? -1 : 1; }).forEach(function (o) {
      L.push('• ' + o.time + ' ' + o.t + (o.loc ? ' 📍' + o.loc : '') + (inGroup ? (o.both ? ' 👫' : o.who === 'Isteri' ? ' 👩' : ' 👨') : (o.both ? ' 👫' : '')));
    });
  });
  return tgSend_(chatId, L.join('\n'));
}

// ==========================================
// KESIHATAN: temujanji, vaksin (PIK KKM), rawatan, profil
// ==========================================
var KS_ORANG_RE_ = /^.{1,50}$/;
MODULES_.temujanji = {
  title: 'Temujanji', sheet: 'Kesihatan_Temujanji', prefix: 'kt_', statusField: true,
  titleOf: function (o) { return (/^💉/.test(o.title) ? '' : '🩺 ') + o.title + (o.who ? ' (' + o.who + ')' : ''); },
  fields: [
    fld_('who', 'Untuk', 'text', { req: true, max: 50 }),
    fld_('title', 'Temujanji', 'text', { req: true, max: 120, ph: 'cth: Pemeriksaan gigi, Rawatan susulan' }),
    fld_('date', 'Tarikh', 'date', { req: true, half: true }),
    fld_('time', 'Masa', 'time', { half: true }),
    fld_('endTime', 'Hingga', 'time', { half: true }),
    fld_('place', 'Klinik / hospital', 'text', { max: 120, half: true }),
    fld_('note', 'Catatan', 'text', { max: 300, ph: 'cth: Bawa buku rekod, puasa 8 jam' }),
    fld_('remind', 'Ingatkan (hari awal)', 'num', { def: 3, fmt: '0', half: true }),
    fld_('status', 'Status', 'select', { opts: ['pending', 'completed'], hide: true }),
    fld_('eventId', 'Acara kalendar', 'text', { max: 200, hide: true }),
    fld_('eventCal', 'Kalendar', 'text', { max: 20, hide: true }),
    fld_('eventKey', 'Kunci acara', 'text', { max: 120, hide: true }),
    fld_('rawatanId', 'Rawatan', 'text', { max: 40, hide: true })
  ],
  derive: function (o) { return { dueDate: o.status !== 'completed' ? o.date : '', remind: o.remind === '' ? 3 : o.remind }; }
};
MODULES_.vaksin = {
  title: 'Vaksin', sheet: 'Kesihatan_Vaksin', prefix: 'kv_',
  titleOf: function (o) { return '💉 ' + o.name + ' (' + o.child + ')'; },
  fields: [
    fld_('child', 'Anak', 'text', { req: true, max: 50 }),
    fld_('code', 'Kod', 'text', { max: 20, hide: true }),
    fld_('name', 'Vaksin', 'text', { req: true, max: 100 }),
    fld_('given', 'Tarikh diberi', 'date', { half: true }),
    fld_('clinic', 'Klinik', 'text', { max: 100, half: true }),
    fld_('status', 'Status', 'select', { opts: ['Diberi', 'Tidak berkenaan', 'Dijadualkan'] }),
    fld_('due', 'Tarikh dijadualkan (vaksin pilihan)', 'date', { half: true }),
    fld_('note', 'Catatan', 'text', { max: 200, ph: 'cth: No. kelompok, kesan sampingan' })
  ]
};
MODULES_.rawatan = {
  title: 'Rawatan', sheet: 'Kesihatan_Rawatan', prefix: 'kr_',
  titleOf: function (o) { return o.reason + ' (' + o.who + ')'; },
  fields: [
    fld_('date', 'Tarikh', 'date', { req: true, half: true }),
    fld_('who', 'Pesakit', 'text', { req: true, max: 50, half: true }),
    fld_('clinic', 'Klinik / hospital', 'text', { max: 120 }),
    fld_('reason', 'Sebab lawatan', 'text', { req: true, max: 150, ph: 'cth: Demam, batuk' }),
    fld_('diagnosis', 'Diagnosis', 'text', { max: 200 }),
    fld_('meds', 'Ubat diberi', 'long', { max: 1000, ph: 'cth: Paracetamol 5ml 3x sehari' }),
    fld_('mc', 'MC (hari)', 'num', { fmt: '0', half: true }),
    fld_('cost', 'Kos (RM)', 'num', { fmt: '0.00', half: true }),
    fld_('payer', 'Dibayar oleh', 'select', { opts: ['Sendiri', 'Panel majikan', 'Insurans'], half: true }),
    fld_('account', 'Dibayar dari akaun', 'acct', { max: 60, half: true }),
    fld_('insurer', 'Insurans / takaful', 'text', { max: 80, half: true }),
    fld_('claimStatus', 'Status tuntutan', 'select', { opts: ['Belum tuntut', 'Dituntut', 'Dibayar', 'Ditolak'], blank: true, half: true }),
    fld_('claimAmount', 'Jumlah dibayar balik (RM)', 'num', { fmt: '0.00', half: true }),
    fld_('claimDate', 'Tarikh dibayar balik', 'date', { half: true }),
    fld_('claimAccount', 'Dibayar balik ke akaun', 'acct', { max: 60 }),
    fld_('files', 'Fail', 'text', { max: 3000, hide: true }),
    fld_('apptId', 'Temujanji', 'text', { max: 40, hide: true })
  ]
};
MODULES_.profilSihat = {
  title: 'Profil Kesihatan', sheet: 'Kesihatan_Profil', prefix: 'kp_',
  titleOf: function (o) { return o.who; },
  fields: [
    fld_('who', 'Nama', 'text', { req: true, max: 50 }),
    fld_('blood', 'Jenis darah', 'select', { opts: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'], blank: true, half: true }),
    fld_('allergy', 'Alahan', 'text', { max: 200, ph: 'cth: Penisilin, kacang', half: true }),
    fld_('chronic', 'Penyakit kronik', 'text', { max: 200, ph: 'cth: Asma, darah tinggi' }),
    fld_('meds', 'Ubat harian', 'text', { max: 200 }),
    fld_('clinic', 'Klinik biasa', 'text', { max: 120, half: true }),
    fld_('doctor', 'Doktor', 'text', { max: 80, half: true }),
    fld_('panelEmployer', 'Panel majikan (syarikat)', 'text', { max: 80, half: true }),
    fld_('panelNo', 'No. kad panel / pekerja', 'text', { max: 60, half: true }),
    fld_('panelLimit', 'Had panel setahun (RM)', 'num', { fmt: '0.00', half: true }),
    fld_('insurer', 'Insurans / takaful', 'text', { max: 80, half: true }),
    fld_('policyNo', 'No. polisi / kad perubatan', 'text', { max: 60, half: true }),
    fld_('emergency', 'Hubungi waktu kecemasan', 'text', { max: 120, ph: 'cth: Ayah 012-3456789', half: true }),
    fld_('note', 'Catatan', 'text', { max: 300 })
  ]
};
DUE_MODULES_.push('temujanji');

// Jadual Program Imunisasi Kebangsaan (Protokol Pediatrik KKM, edisi ke-5): umur dalam bulan
var KS_PIK_ = [
  { c: 'BCG', n: 'BCG', m: 0 }, { c: 'HB1', n: 'Hepatitis B (dos 1)', m: 0 },
  { c: 'HX1', n: '6-dalam-1 DTaP-IPV-HepB-Hib (dos 1)', m: 2 }, { c: 'HX2', n: '6-dalam-1 (dos 2)', m: 3 },
  { c: 'PCV1', n: 'Pneumokokal (dos 1)', m: 4 }, { c: 'HX3', n: '6-dalam-1 (dos 3)', m: 5 },
  { c: 'PCV2', n: 'Pneumokokal (dos 2)', m: 6 }, { c: 'MSB', n: 'Campak (Sabah)', m: 6, negeri: 'Sabah' },
  { c: 'MMR1', n: 'MMR (dos 1)', m: 9 }, { c: 'JE1', n: 'Japanese Encephalitis (Sarawak) dos 1', m: 9, negeri: 'Sarawak' },
  { c: 'MMR2', n: 'MMR (dos 2)', m: 12 }, { c: 'PCV3', n: 'Pneumokokal (penggalak)', m: 15 },
  { c: 'HX4', n: '6-dalam-1 (penggalak)', m: 18 }, { c: 'JE2', n: 'Japanese Encephalitis (Sarawak) dos 2', m: 21, negeri: 'Sarawak' },
  { c: 'DT', n: 'DT penggalak (Darjah 1, di sekolah)', m: 84, sek: 1 },
  { c: 'HPV', n: 'HPV (Tingkatan 1, perempuan, di sekolah)', m: 156, sek: 1, sex: 'Perempuan' },
  { c: 'TT', n: 'Tetanus penggalak (Tingkatan 3, di sekolah)', m: 180, sek: 1 }
];
function ksNegeri_() { try { var zi = zoneInfo_(prop_('SOLAT_ZONE')); return zi ? zi[1] : ''; } catch (e) { return ''; } }
function ksVaksin_(today) {
  var negeri = ksNegeri_(), rec = modRows_('vaksin'), out = [];
  modRows_('anak').forEach(function (a) {
    if (!a.birth) return;
    var nm = String(a.name).toLowerCase(), mine = rec.filter(function (r) { return String(r.child).toLowerCase() === nm; });
    var byCode = {}; mine.forEach(function (r) { if (r.code) byCode[r.code] = r; });
    var doses = KS_PIK_.filter(function (d) { return (!d.negeri || d.negeri === negeri) && (!d.sex || a.sex !== 'Lelaki'); }).map(function (d) {
      var due = addMonths_(a.birth, d.m), r = byCode[d.c], days = diffDays_(today, due), st;
      if (r && r.status === 'Diberi') st = 'diberi';
      else if (r && r.status === 'Tidak berkenaan') st = 'skip';
      else if (days > 14) st = 'akan';
      else if (days >= -(d.sek ? 365 : 30)) st = 'perlu';
      else st = 'tertunggak';
      return { c: d.c, n: d.n, m: d.m, sek: !!d.sek, due: due, days: days, st: st, id: r ? r.id : '', given: r ? r.given : '', clinic: r ? r.clinic : '', note: r ? r.note : '' };
    });
    mine.filter(function (r) { return !r.code; }).forEach(function (r) {
      var due = r.due || r.given || '', days = due ? diffDays_(today, due) : 0;
      doses.push({ c: '', n: r.name, m: null, opt: true, due: due, days: days, id: r.id, given: r.given, clinic: r.clinic, note: r.note,
                   st: r.status === 'Diberi' ? 'diberi' : r.status === 'Tidak berkenaan' ? 'skip' : days > 14 ? 'akan' : days >= -30 ? 'perlu' : 'tertunggak' });
    });
    doses.sort(function (x, y) { return String(x.due) < String(y.due) ? -1 : String(x.due) > String(y.due) ? 1 : 0; });
    var pend = doses.filter(function (d) { return d.st === 'perlu' || d.st === 'tertunggak' || d.st === 'akan'; });
    out.push({ name: a.name, id: a.id, birth: a.birth, sex: a.sex, ageM: a.ageM, doses: doses,
               done: doses.filter(function (d) { return d.st === 'diberi'; }).length, total: doses.filter(function (d) { return d.st !== 'skip'; }).length,
               late: doses.filter(function (d) { return d.st === 'tertunggak'; }).length, next: pend[0] || null });
  });
  return out;
}
function ksFolder_() {
  var id = prop_('KS_FOLDER_ID'), f = null;
  if (id) { try { f = DriveApp.getFolderById(id); if (f.isTrashed()) f = null; } catch (e) { f = null; } }
  if (!f) { f = DriveApp.createFolder('Hub Rumah Tangga - Kesihatan'); PropertiesService.getScriptProperties().setProperty('KS_FOLDER_ID', f.getId()); }
  return f;
}
function ksMigrate_() {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('KESIHATAN_V1')) return;
  withLock_(30000, function () {
    if (P.getProperty('KESIHATAN_V1')) return;
    var sh = getSheet_(modCfg_('penting')), moved = [];
    modRows_('penting').forEach(function (o) {
      if (['Vaksin', 'Temujanji Doktor', 'Kesihatan'].indexOf(o.category) < 0 || (o.repeat && o.repeat !== 'Tiada')) return;
      modInsert_('temujanji', { who: o.who || 'Keluarga', title: (o.category === 'Vaksin' ? '💉 ' : '') + o.title, date: o.date, note: o.note || '', status: o.status || 'pending', remind: o.remind === '' ? 3 : o.remind });
      moved.push(o.id);
    });
    moved.map(function (id) { return findRow_(sh, id); }).filter(Boolean).sort(function (a, b) { return b - a; }).forEach(function (r) { sh.deleteRow(r); });
    P.setProperty('KESIHATAN_V1', dkStamp_() + ' (' + moved.length + ' dipindah)');
  });
}
function ksOrang_() { return ['Suami', 'Isteri'].concat(modRows_('anak').map(function (a) { return a.name; })); }
function kesihatanData() {
  return api_(function () {
    ksMigrate_();
    var today = todayKey_(), yr = today.substring(0, 4), profil = modRows_('profilSihat'), raw = modRows_('rawatan');
    var panel = {};
    profil.forEach(function (p) { if (Number(p.panelLimit) > 0) panel[p.who] = { used: 0, limit: Number(p.panelLimit), employer: p.panelEmployer || '' }; });
    raw.forEach(function (r) {
      r.fileList = dokFiles_(r);
      if (r.payer === 'Panel majikan' && String(r.date).substring(0, 4) === yr) {
        // panel ditaja majikan: dikira pada pemegang kad (anak -> panel Suami/Isteri yang mempunyai had)
        var k = panel[r.who] ? r.who : Object.keys(panel).filter(function (w) { return w === 'Suami' || w === 'Isteri'; })[0] || r.who;
        panel[k] = panel[k] || { used: 0, limit: 0, employer: '' };
        panel[k].used = r2_(panel[k].used + (Number(r.cost) || 0));
      }
    });
    return { success: true, today: today, orang: ksOrang_(), anak: modRows_('anak'), profil: profil, temujanji: modRows_('temujanji'),
             rawatan: raw.sort(function (a, b) { return a.date < b.date ? 1 : -1; }), vaksin: ksVaksin_(today), panel: panel, negeri: ksNegeri_() };
  });
}
// Vaksin: tanda diberi / tidak berkenaan / batal
function vaksinTanda(child, code, p) {
  return write_(function () {
    p = p || {};
    var d = KS_PIK_.filter(function (x) { return x.c === code; })[0];
    if (!d) throw new Error('Kod vaksin tidak sah.');
    var nm = String(child).toLowerCase(), ex = modRows_('vaksin').filter(function (r) { return String(r.child).toLowerCase() === nm && r.code === code; })[0];
    if (p.batal) { if (ex) deleteById_(modCfg_('vaksin'), ex.id); return { success: true }; }
    var o = { child: child, code: code, name: d.n, given: p.given ? normDate_(p.given, tz_()) : '', clinic: str_(p.clinic, 100), note: str_(p.note, 200), status: p.skip ? 'Tidak berkenaan' : 'Diberi', due: '' };
    if (o.given) parseDateKey_(o.given);
    if (ex) { o.id = ex.id; modWriteObj_('vaksin', findRow_(getSheet_(modCfg_('vaksin')), ex.id), o); }
    else o.id = modInsert_('vaksin', o);
    return { success: true, id: o.id };
  });
}
function vaksinTandaBanyak(child, codes, p) {
  return write_(function () {
    (codes || []).slice(0, 30).forEach(function (c) { var r = vaksinTanda(child, c, p); if (r.success === false) throw new Error(r.message); });
    return { success: true, n: (codes || []).length };
  });
}
// Temujanji: simpan + acara Google Calendar (Q5)
function temujanjiSimpan(rec, cal) {
  return write_(function () {
    rec = rec || {};
    var sh = getSheet_(modCfg_('temujanji')), row = rec.id ? findRow_(sh, rec.id) : 0, old = row ? modFindObj_('temujanji', rec.id) : null;
    rec = gabungAsal_('temujanji', old, rec);
    var o = Object.assign({}, old || {}, rec), vals = modValues_('temujanji', o);
    Object.keys(vals).forEach(function (k) { o[k] = vals[k]; });
    if (!o.status) o.status = 'pending';
    var key = [o.title, o.who, o.date, o.time, o.endTime, o.place].join('|'), note = '';
    var buang = function () {
      if (!o.eventId) return;
      try { var ev = findEvent_(o.eventId, o.eventCal || 'primary', (old || o).date); if (ev) ev.deleteEvent(); } catch (e) {}
      o.eventId = ''; o.eventCal = ''; o.eventKey = '';
    };
    if (cal && o.time && o.status !== 'completed') {
      if (o.eventKey !== key) {
        buang();
        var en = o.endTime && o.endTime > o.time ? o.endTime : ('0' + Math.min(23, Number(o.time.substring(0, 2)) + 1)).slice(-2) + o.time.substring(2);
        var r = addSharedEvent({ title: '🩺 ' + o.title + ' (' + o.who + ')', startDate: o.date, endDate: o.date, startTime: o.time, endTime: en <= o.time ? '23:59' : en, isAllDay: false,
                                 location: o.place, targetCal: o.who === 'Suami' ? 'suami' : o.who === 'Isteri' ? 'isteri' : 'semua', remind: 60 });
        if (r && r.success !== false) { o.eventId = r.id || ''; o.eventCal = r.cal || 'primary'; o.eventKey = key; note = r.note || ''; }
        else note = 'Acara kalendar tidak dapat dicipta: ' + (r && r.message || '');
      }
    } else if (!cal || !o.time) buang();
    if (row) modWriteObj_('temujanji', row, o); else o.id = modInsert_('temujanji', o);
    return { success: true, id: o.id, note: note, calendar: !!o.eventId };
  });
}
function temujanjiPadam(id) {
  return write_(function () {
    var o = modFindObj_('temujanji', id);
    if (o && o.eventId) { try { var ev = findEvent_(o.eventId, o.eventCal || 'primary', o.date); if (ev) ev.deleteEvent(); } catch (e) {} }
    return buangRekod_(modCfg_('temujanji'), id);
  });
}
// Rawatan: simpan + Bajet (Sendiri/Insurans = belanja; Panel majikan = tiada belanja; tuntutan dibayar = pendapatan)
function ksBelanjaSync_(ref, want, obj, sampah) {
  var ex = modRows_('belanja').filter(function (t) { return t.ref === ref; })[0];
  if (!want) { if (ex) (sampah ? buangRekod_ : deleteById_)(modCfg_('belanja'), ex.id); return; }
  if (ex) { var o = Object.assign({}, ex, obj); modWriteObj_('belanja', findRow_(getSheet_(modCfg_('belanja')), ex.id), o); }
  else modInsert_('belanja', Object.assign({ pocket: 'Bersama', who: CURRENT_WHO_, ref: ref }, obj));
}
function rawatanSimpan(rec) {
  return write_(function () {
    rec = rec || {};
    var sh = getSheet_(modCfg_('rawatan')), row = rec.id ? findRow_(sh, rec.id) : 0, old = row ? modFindObj_('rawatan', rec.id) : null;
    rec = gabungAsal_('rawatan', old, rec);
    var o = Object.assign({}, old || {}, rec), vals = modValues_('rawatan', o);
    Object.keys(vals).forEach(function (k) { o[k] = vals[k]; });
    if (o.payer !== 'Insurans') { o.claimStatus = ''; o.claimAmount = ''; o.claimDate = ''; }
    if (o.payer === 'Insurans' && !o.claimStatus) o.claimStatus = 'Belum tuntut';
    if (row) modWriteObj_('rawatan', row, o); else o.id = modInsert_('rawatan', o);
    var cost = Number(o.cost) || 0, acc = o.account || defaultAccount_(CURRENT_WHO_);
    ksBelanjaSync_('SIHAT:' + o.id, (o.payer === 'Sendiri' || o.payer === 'Insurans') && cost > 0,
      { date: o.date, amount: r2_(cost), category: 'Kesihatan', note: 'Rawatan ' + o.who + ': ' + o.reason, type: 'Perbelanjaan', account: acc });
    var ca = Number(o.claimAmount) || 0;
    ksBelanjaSync_('TUNTUT:' + o.id, o.payer === 'Insurans' && o.claimStatus === 'Dibayar' && ca > 0,
      { date: o.claimDate || todayKey_(), amount: r2_(ca), category: 'Lain-lain', note: 'Tuntutan ' + (o.insurer || 'insurans') + ': ' + o.reason + ' (' + o.who + ')', type: 'Pendapatan', account: o.claimAccount || acc });
    if (o.apptId) { try { var ar = findRow_(getSheet_(modCfg_('temujanji')), o.apptId); if (ar) { var ap = modFindObj_('temujanji', o.apptId); ap.status = 'completed'; ap.rawatanId = o.id; modWriteObj_('temujanji', ar, ap); } } catch (eA) {} }
    return { success: true, id: o.id };
  });
}
function rawatanPadam(id) {
  return write_(function () {
    ksBelanjaSync_('SIHAT:' + id, false, null, true); ksBelanjaSync_('TUNTUT:' + id, false, null, true);
    return buangRekod_(modCfg_('rawatan'), id);
  });
}
function rawatanFail(id, p) {
  return write_(function () {
    p = p || {};
    var sh = getSheet_(modCfg_('rawatan')), row = findRow_(sh, id);
    if (!row) throw new Error('Rekod rawatan tidak dijumpai.');
    var o = modFindObj_('rawatan', id), list = dokFiles_(o);
    if (list.length >= 4) throw new Error('Had 4 fail bagi setiap rawatan.');
    var s = String(p.b64 || '');
    if (!s || s.length > 14000000) throw new Error('Fail tidak sah atau terlalu besar (maks 10MB).');
    if (!/^(image\/(png|jpe?g|webp|heic|heif)|application\/pdf)$/i.test(String(p.mime || ''))) throw new Error('Hanya gambar atau PDF dibenarkan.');
    var nm = str_(p.name, 40) || 'Resit';
    var f = ksFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(s), p.mime, str_(o.date + ' ' + o.who + ' - ' + nm, 110).replace(/[\\\/:*?"<>|]/g, '_')));
    list.push({ u: f.getUrl(), n: nm, d: todayKey_() });
    o.files = JSON.stringify(list.map(function (x) { return { u: x.u, n: str_(x.n, 40), d: x.d || '' }; }));
    modWriteObj_('rawatan', row, o);
    return { success: true, files: list };
  });
}
function rawatanFailPadam(id, idx) {
  return write_(function () {
    var sh = getSheet_(modCfg_('rawatan')), row = findRow_(sh, id);
    if (!row) throw new Error('Rekod rawatan tidak dijumpai.');
    var o = modFindObj_('rawatan', id), list = dokFiles_(o), f = list[Number(idx)];
    if (!f) throw new Error('Fail tidak dijumpai.');
    try { var m = /\/d\/([A-Za-z0-9_-]{20,})/.exec(f.u); if (m) DriveApp.getFileById(m[1]).setTrashed(true); } catch (e) {}
    list.splice(Number(idx), 1);
    o.files = JSON.stringify(list);
    modWriteObj_('rawatan', row, o);
    return { success: true, files: list };
  });
}

// ==========================================
// DAPUR: LAUK ANAK (dimasak, chiller / freezer) - berasingan daripada barang mentah
// Tempoh selamat (University of Illinois Extension, makanan bayi buatan sendiri):
// chiller 2 hari (sayur/buah/bijirin), 1 hari (daging/ayam/ikan/telur); freezer 1 bulan
// ==========================================
var LA_JENIS_ = ['Sayur / buah / bijirin', 'Ada daging / ayam / ikan / telur'];
function laGunaSebelum_(o) {
  if (!o.cooked) return '';
  var hari = o.place === 'Freezer' ? 30 : (o.type === LA_JENIS_[1] ? 1 : 2);
  return addDays_(o.cooked, hari);
}
MODULES_.laukAnak = {
  title: 'Lauk Anak', sheet: 'Dapur_LaukAnak', prefix: 'la_',
  titleOf: function (o) { return '🍼 ' + o.name + (o.child ? ' (' + o.child + ')' : ''); },
  fields: [
    fld_('name', 'Lauk', 'text', { req: true, max: 80, ph: 'cth: Bubur ayam brokoli' }),
    fld_('child', 'Untuk', 'text', { max: 50, half: true }),
    fld_('type', 'Kandungan', 'select', { opts: LA_JENIS_, half: true }),
    fld_('place', 'Simpan di', 'select', { opts: ['Chiller', 'Freezer'], half: true }),
    fld_('cooked', 'Tarikh dimasak', 'date', { req: true, half: true }),
    fld_('portions', 'Bilangan bekas', 'num', { fmt: '0', half: true }),
    fld_('useBy', 'Guna sebelum', 'date', { half: true }),
    fld_('note', 'Catatan', 'text', { max: 200, ph: 'cth: Tanpa garam, tekstur kasar' }),
    fld_('reaction', 'Reaksi / alahan', 'text', { max: 200, ph: 'cth: Ruam selepas makan' }),
    fld_('status', 'Status', 'select', { opts: ['Ada', 'Habis', 'Dibuang'], half: true }),
    fld_('doneDate', 'Tarikh habis', 'date', { hide: true }),
    fld_('autoUse', 'Guna sebelum automatik', 'select', { opts: ['Ya', 'Tidak'], hide: true })
  ],
  beforeSave: function (v) {
    if (!v.status) v.status = 'Ada';
    if (!v.place) v.place = 'Freezer';
    if (!v.type) v.type = LA_JENIS_[0];
    var auto = laGunaSebelum_(v);
    if (!v.useBy || v.autoUse !== 'Tidak') { v.useBy = auto; v.autoUse = 'Ya'; }   // 'Tidak' = pengguna tetapkan tarikh sendiri
    if (v.status !== 'Ada' && !v.doneDate) v.doneDate = todayKey_();
    if (v.status === 'Ada') v.doneDate = '';
  },
  derive: function (o, today) { return { dueDate: o.status === 'Ada' ? o.useBy : '', daysLeft: o.useBy ? diffDays_(today, o.useBy) : null }; }
};
function laukData() {
  return api_(function () {
    return { success: true, rows: modRows_('laukAnak'), anak: modRows_('anak').map(function (a) { return a.name; }), today: todayKey_() };
  });
}
function laukStatus(id, st) {
  return write_(function () {
    if (['Ada', 'Habis', 'Dibuang'].indexOf(st) < 0) throw new Error('Status tidak sah.');
    var sh = getSheet_(modCfg_('laukAnak')), row = findRow_(sh, id);
    if (!row) throw new Error('Lauk tidak dijumpai.');
    var o = modFindObj_('laukAnak', id);
    o.status = st; o.doneDate = st === 'Ada' ? '' : todayKey_();
    modWriteObj_('laukAnak', row, o);
    return { success: true };
  });
}
// Guna 1 bekas: tolak bilangan; bila tinggal 0, status jadi Habis
function laukGuna(id) {
  return write_(function () {
    var sh = getSheet_(modCfg_('laukAnak')), row = findRow_(sh, id);
    if (!row) throw new Error('Lauk tidak dijumpai.');
    var o = modFindObj_('laukAnak', id), n = Number(o.portions) || 0;
    if (o.status !== 'Ada') throw new Error('Lauk ini sudah habis.');
    n = Math.max(0, n - 1);
    o.portions = n;
    if (n === 0) { o.status = 'Habis'; o.doneDate = todayKey_(); }
    modWriteObj_('laukAnak', row, o);
    return { success: true, portions: n, habis: n === 0 };
  });
}
// Telegram /lauk
function tgLauk_(chatId) {
  var today = todayKey_(), L = modRows_('laukAnak').filter(function (o) { return o.status === 'Ada'; }).sort(function (a, b) { return a.useBy < b.useBy ? -1 : 1; });
  if (!L.length) return tgSend_(chatId, '🍼 Tiada lauk anak dalam simpanan.');
  var txt = '🍼 Lauk anak (' + L.length + ')\n' + L.map(function (o) {
    var d = diffDays_(today, o.useBy);
    return (o.place === 'Freezer' ? '❄️ ' : '🧊 ') + o.name + (o.child ? ' · ' + o.child : '') + (o.portions ? ' · ' + o.portions + ' bekas' : '') +
      ' · ' + (d < 0 ? '⚠️ tamat ' + fmt_(parseDateKey_(o.useBy), 'dd/MM') : d === 0 ? 'guna hari ini' : d === 1 ? 'guna sebelum esok' : 'hingga ' + fmt_(parseDateKey_(o.useBy), 'dd/MM'));
  }).join('\n') + '\n\nTekan −1 bila guna satu bekas, atau ✓ bila habis:';
  return tgApi_('sendMessage', { chat_id: chatId, text: txt, reply_markup: { inline_keyboard: laukKb_(L) } });
}
function laukKb_(L) {
  return L.slice(0, 12).map(function (o) {
    var r = [{ text: '✓ ' + o.name, callback_data: 'lh:' + o.id }];
    if (Number(o.portions) > 0) r.unshift({ text: '−1 bekas (' + o.portions + ')', callback_data: 'lg:' + o.id });
    return r;
  });
}

// Kenderaan / Penyelenggaraan rumah: rekod "siap" -> tarikh terakhir (+ odometer, kos -> belanja)
function periodicDone(key, id, date, km, cost, who) {
  return write_(function () {
    if (key !== 'kenderaan' && key !== 'rumah') throw new Error('Modul tidak sah.');
    var dkey = date ? normDate_(date, tz_()) : todayKey_();
    parseDateKey_(dkey);
    var sh = getSheet_(modCfg_(key)), row = findRow_(sh, id);
    if (!row) throw new Error('Rekod tidak dijumpai.');
    var o = modFindObj_(key, id);
    o.lastDate = dkey;
    if (key === 'kenderaan' && km !== '' && km != null && isFinite(Number(km))) {
      o.lastKm = Number(km);
      // Kemas kini odometer kenderaan jika bacaan lebih tinggi
      if (o.vehicleId) {
        var v = modFindObj_('kereta', o.vehicleId);
        if (v && (v.odometer === '' || Number(km) > Number(v.odometer))) krSetKm_(o.vehicleId, Number(km), dkey);
      }
    }
    var c = Number(cost);
    if (isFinite(c) && c > 0) {
      o.cost = c;
      modInsert_('belanja', {
        date: dkey, category: key === 'kenderaan' ? 'Kenderaan' : 'Rumah', amount: c,
        note: key === 'kenderaan' ? (o.vehicle + ' - ' + o.service) : o.title, who: who,
        type: 'Perbelanjaan', pocket: 'Bersama', account: defaultAccount_(who || CURRENT_WHO_), vehicleId: key === 'kenderaan' ? (o.vehicleId || '') : ''
      });
    }
    modWriteObj_(key, row, o);
    return { success: true };
  });
}

// ==========================================
// MENU, RESEPI & SHOPPING
// ==========================================

function splitList_(t) {
  return String(t || '').split(/[\n,;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
}
function stockNames_() {
  return modRows_('dapur').filter(function (i) { return i.kind !== 'Sekali' && i.status !== 'Habis'; })
    .map(function (i) { return i.name.toLowerCase(); });
}
function inStock_(ing, stock) {
  var g = ing.toLowerCase();
  if (g.length < 3) return false;
  return stock.some(function (s) { return s.length >= 3 && (s.indexOf(g) > -1 || g.indexOf(s) > -1); });
}
// Bahan yang tiada dalam stok (status Ada/Sikit) dimasukkan ke Senarai Beli DapurKu
function addMissingToShopping_(ings) {
  var stock = stockNames_(), added = [], seen = {};
  ings.forEach(function (ing) {
    var k = ing.toLowerCase();
    if (seen[k] || /^— .* —$/.test(ing)) return;
    seen[k] = true;
    if (inStock_(ing, stock)) return;
    var r = dkSekali_(ing);
    if (r !== 'ada') added.push(ing);
  });
  return added;
}

function menuToShopping(owner) {
  return write_(function () {
    var ings = [];
    modRows_('menu').forEach(function (o) { ings = ings.concat(splitList_(o.ingredients)); });
    if (!ings.length) throw new Error('Tiada bahan dalam menu. Isi ruangan "Bahan" pada menu.');
    var added = addMissingToShopping_(ings);
    return { success: true, added: added };
  });
}

function recipeMatch() {
  return api_(function () {
    var stock = stockNames_();
    var rows = modRows_('resepi').map(function (o) {
      var ings = splitList_(o.ingredients), have = [], missing = [];
      ings.forEach(function (i) { (inStock_(i, stock) ? have : missing).push(i); });
      return { id: o.id, title: o.title, category: o.category, steps: o.steps, have: have, missing: missing,
               pct: ings.length ? Math.round(have.length / ings.length * 100) : 0 };
    });
    rows.sort(function (a, b) { return b.pct - a.pct || a.missing.length - b.missing.length; });
    return { success: true, rows: rows };
  });
}

function recipeToShopping(id, owner) {
  return write_(function () {
    var o = modFindObj_('resepi', id);
    if (!o) throw new Error('Resepi tidak dijumpai.');
    return { success: true, added: addMissingToShopping_(splitList_(o.ingredients)) };
  });
}

// ==========================================
// DAPURKU: BARANG DAPUR, SENARAI BELI, MENU & REKOD
// ==========================================
// Satu senarai barang (sheet Dapur_Barang) dengan status Ada/Sikit/Habis.
// Senarai Beli = barang tetap berstatus Sikit/Habis (kecuali Lauk Dimasak) + item sekali beli.
// Belanja dapur direkod sebagai transaksi Bajet (kategori Dapur); had bajet = Had Kategori "Dapur".

function dkStamp_() { return fmt_(new Date(), 'yyyy-MM-dd HH:mm'); }

function dkRows_() {
  dkMigrate_();
  return modRows_('dapur').map(function (o) {
    if (!o.kind) o.kind = 'Tetap';
    if (DK_STATUS_.indexOf(o.status) < 0) o.status = 'Ada';
    return o;
  });
}

// Senarai Beli: tetap Sikit/Habis (lauk dimasak tidak dibeli) + item sekali
function dkBeli_(rows) {
  return rows.filter(function (i) {
    return i.kind === 'Sekali' || (i.status !== 'Ada' && i.zone !== 'Lauk Dimasak');
  });
}

// Guna dulu: barang yang masih ada dan luput dalam 3 hari (termasuk yang sudah luput)
function dkGuna_(rows, today) {
  return rows.filter(function (i) { return i.kind !== 'Sekali' && i.status !== 'Habis' && i.expiry; })
    .map(function (i) { i.days = diffDays_(today, i.expiry); return i; })
    .filter(function (i) { return i.days <= 3; })
    .sort(function (a, b) { return a.days - b.days; });
}

// Teka zon dan lorong daripada nama barang
var DK_KATA_ = {
  anak: /lampin|diaper|pampers|formula|bedak bayi|tisu basah|wipes|botol susu|puting/,
  cuci: /sabun|pencuci|detergen|softener|pelembut|peluntur|clorox|dynamo|breeze|span\b|berus|tisu|plastik sampah|beg sampah|ubat nyamuk|syampu|ubat gigi|pewangi|lantai|pinggan/,
  rempah: /rempah|serbuk|kunyit|jintan|lada hitam|lada sulah|kayu manis|bunga lawang|pelaga|cengkih|cengkeh|garam masala|ketumbar|halba|kas kas|biji sawi/,
  sejukbeku: /nugget|sosej|bebola|fishball|frozen|beku|daging cincang|burger|kentang goreng/,
  basah: /ayam|daging|ikan|udang|sotong|ketam|kerang|kambing|telur|susu(?! formula)|keju|mentega|butter|yogurt|yoghurt|tauhu|tempe|fucuk|santan segar/,
  sayur: /sayur|bayam|kangkung|sawi|kobis|kubis|brokoli|lobak|timun|tomato|terung|kacang panjang|kacang buncis|bendi|cili|bawang|halia|lengkuas|serai|limau|pisang|epal|oren|betik|tembikai|kentang|daun|pucuk|taugeh|cendawan|labu|petola|peria|jagung|nanas|mangga|anggur|buah/
};
function dkGuess_(name) {
  var n = String(name || '').toLowerCase();
  if (DK_KATA_.anak.test(n)) return { zone: 'Barang Anak', lane: 'Pencuci & Keperluan' };
  if (DK_KATA_.cuci.test(n)) return { zone: 'Bawah Sinki', lane: 'Pencuci & Keperluan' };
  if (DK_KATA_.rempah.test(n)) return { zone: 'Rak Rempah', lane: 'Barang Kering & Sos' };
  if (DK_KATA_.sejukbeku.test(n)) return { zone: 'Freezer', lane: 'Barang Basah & Sejuk' };
  if (DK_KATA_.basah.test(n)) return { zone: /ayam|daging|ikan|udang|sotong|ketam|kerang|kambing/.test(n) ? 'Freezer' : 'Chiller', lane: 'Barang Basah & Sejuk' };
  if (DK_KATA_.sayur.test(n)) return { zone: /bawang|kentang/.test(n) ? 'Pantry Kering' : 'Chiller', lane: 'Sayur & Buah' };
  return { zone: 'Pantry Kering', lane: 'Barang Kering & Sos' };
}

// Padanan nama: sama tepat, atau semua perkataan (>= 3 huruf) nama sedia ada terkandung dalam nama dicari
function dkMatch_(rows, name) {
  var want = String(name || '').trim().toLowerCase(), best = null, bestLen = 0;
  if (!want) return null;
  for (var i = 0; i < rows.length; i++) {
    var have = String(rows[i].name).trim().toLowerCase();
    if (!have) continue;
    if (have === want) return rows[i];
    var words = have.split(/\s+/).filter(function (w) { return w.length >= 3; });
    if (have.length >= 3 && words.length && words.every(function (w) { return want.indexOf(w) > -1; }) && have.length > bestLen) { best = rows[i]; bestLen = have.length; }
  }
  if (best) return best;
  // Nama ringkas (cth. "kunyit") sepadan dengan SATU barang yang lebih panjang (cth. "Serbuk Kunyit")
  var ww = want.split(/\s+/).filter(function (w) { return w.length >= 4; });
  if (!ww.length) return null;
  var cand = rows.filter(function (r) { var h = String(r.name).toLowerCase(); return ww.every(function (w) { return h.indexOf(w) > -1; }); });
  return cand.length === 1 ? cand[0] : null;
}

function dkPatch_(o, patch) {
  var sh = getSheet_(modCfg_('dapur')), row = findRow_(sh, o.id);
  if (!row) throw new Error('Barang tidak dijumpai.');
  for (var k in patch) o[k] = patch[k];
  o.updated = dkStamp_(); o.by = CURRENT_WHO_ || o.by;
  modWriteObj_('dapur', row, o);
  return o;
}

function dkDeleteIds_(ids) {
  if (!ids.length) return;
  var sh = getSheet_(modCfg_('dapur')), rows = [];
  ids.forEach(function (id) { var r = findRow_(sh, id); if (r) rows.push(r); });
  rows.sort(function (a, b) { return b - a; }).forEach(function (r) { sh.deleteRow(r); });
}

// Tambah ke Senarai Beli. Barang tetap yang sepadan ditanda Habis; jika tiada, item sekali beli dicipta.
// Pulangan: 'baru' | 'tanda' | 'ada'
// Nama barang: huruf besar semua dinormalkan, huruf kecil semua diberi huruf besar pada awal perkataan
function dkName_(t) {
  var n = smartCase_(str_(t, 80));
  if (n && n === n.toLowerCase()) n = n.replace(/(^|\s)(\S)/g, function (m, a, b) { return a + b.toUpperCase(); });
  return n;
}

function dkSekali_(text) {
  var name = dkName_(text);
  if (!name) return 'ada';
  var rows = dkRows_(), hit = dkMatch_(rows, name);
  if (hit && hit.name.length < name.length - 6) hit = null;   // padanan terlalu longgar (nama dicari jauh lebih panjang)
  if (hit) {
    if (hit.kind === 'Sekali' || hit.status !== 'Ada') return 'ada';
    dkPatch_(hit, { status: 'Habis' });
    tgFeed_('shopAdd', hit.name);
    return 'tanda';
  }
  var g = dkGuess_(name);
  modInsert_('dapur', { name: name, zone: '', lane: g.lane, status: 'Habis', kind: 'Sekali', updated: dkStamp_(), by: CURRENT_WHO_ });
  tgFeed_('shopAdd', name);
  return 'baru';
}

// Pindahan sekali sahaja daripada sistem lama (5 sheet inventori, Shopping, waktu menu).
// Sheet lama tidak diubah dan kekal sebagai arkib.
function dkMigrate_() {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('DAPURKU_V1')) return;
  withLock_(30000, function () {
    if (P.getProperty('DAPURKU_V1')) return;
    var have = {}, stamp = dkStamp_(), out = [];
    modRows_('dapur').forEach(function (o) { have[o.name.toLowerCase()] = true; });
    var plan = [['bahan', 'Freezer', 'Barang Basah & Sejuk'], ['sayur', 'Chiller', 'Sayur & Buah'], ['kering', 'Pantry Kering', 'Barang Kering & Sos'],
                ['anak', 'Barang Anak', 'Pencuci & Keperluan'], ['makanan', 'Lauk Dimasak', 'Barang Basah & Sejuk']];
    plan.forEach(function (pl) {
      var list = [];
      try { list = invFetch_(SHEETS_[pl[0]]); } catch (e) { list = []; }
      list.forEach(function (i) {
        var nm = str_(i.name, 80), k = nm.toLowerCase();
        if (!nm || have[k]) return;
        if (pl[0] === 'makanan' && i.quantity <= 0) return;   // lauk yang sudah habis dimakan tidak dibawa
        var zone = pl[1];
        if (pl[0] === 'kering' && DK_KATA_.rempah.test(k)) zone = 'Rak Rempah';
        var exp = (pl[0] === 'makanan' && i.date) ? addDays_(i.date, 3) : '';
        have[k] = true;
        out.push({ name: nm, zone: zone, lane: pl[2], status: i.quantity > 0 ? 'Ada' : 'Habis', expiry: exp, kind: 'Tetap', updated: stamp, by: 'Pindahan' });
      });
    });
    // Shopping lama yang belum dibeli: tandakan barang tetap Habis, selebihnya jadi item sekali beli
    var shop = [];
    try { shop = readRows_(SHEETS_.shopping).filter(function (r) { return String(r[4]) !== 'completed'; }); } catch (e2) { shop = []; }
    shop.forEach(function (r) {
      var nm = str_(String(r[1]), 80), k = nm.toLowerCase();
      if (!nm) return;
      var hit = null;
      out.forEach(function (o) { if (o.name.toLowerCase() === k) hit = o; });
      if (hit) { if (hit.kind === 'Tetap') hit.status = 'Habis'; return; }
      if (have[k]) return;
      have[k] = true;
      out.push({ name: nm, zone: '', lane: dkGuess_(nm).lane, status: 'Habis', kind: 'Sekali', updated: stamp, by: 'Pindahan' });
    });
    out.forEach(function (o) { modInsert_('dapur', o); });
    // Menu: waktu lama dipetakan kepada Tengah Hari / Malam
    var msh = getSheet_(modCfg_('menu')), mlast = msh.getLastRow();
    if (mlast > 1) {
      var mcol = msh.getRange(2, 3, mlast - 1, 1).getValues().map(function (r) {
        var v = String(r[0]);
        return [/malam|petang/i.test(v) ? 'Malam' : 'Tengah Hari'];
      });
      msh.getRange(2, 3, mlast - 1, 1).setValues(mcol);
    }
    P.setProperty('DAPURKU_V1', stamp + ' (' + out.length + ' barang)');
  });
}

function dkView_() {
  var rows = dkRows_(), today = todayKey_();
  return { success: true, items: rows, menu: [], today: today,
           zones: DK_ZONES_, lanes: DK_LANES_, group: !!prop_('TG_GROUP') };
}

function dapurData() { return api_(function () { return dkView_(); }); }

// Tukar status / troli / luput dengan satu sentuhan
function dapurSet(id, patch) {
  return write_(function () {
    var o = modFindObj_('dapur', id);
    if (!o) throw new Error('Barang tidak dijumpai.');
    patch = patch || {};
    var p = {};
    if (DK_STATUS_.indexOf(patch.status) > -1) {
      p.status = patch.status;
      if (patch.status === 'Ada') p.cart = '';
      if (o.status !== patch.status && o.kind !== 'Sekali') {
        if (patch.status === 'Habis') tgFeed_('dkHabis', o.name);
        else if (patch.status === 'Sikit') tgFeed_('dkSikit', o.name);
      }
    }
    if ('cart' in patch) p.cart = patch.cart ? 'Ya' : '';
    if ('expiry' in patch) p.expiry = patch.expiry || '';
    dkPatch_(o, p);
    return { success: true, item: o };
  });
}

function dapurSave(rec) {
  return write_(function () {
    rec = rec || {};
    var name = dkName_(rec.name);
    if (!name) throw new Error('Nama barang diperlukan.');
    var rows = dkRows_();
    var dup = rows.filter(function (x) { return x.name.toLowerCase() === name.toLowerCase() && x.id !== rec.id; })[0];
    if (dup) throw new Error('"' + dup.name + '" sudah ada dalam senarai. Sila edit barang tersebut.');
    var o = rec.id ? rows.filter(function (x) { return x.id === rec.id; })[0] : null;
    if (rec.id && !o) throw new Error('Barang tidak dijumpai.');
    if (o) { rec = gabungAsal_('dapur', o, rec); name = dkName_(rec.name) || name; }
    var g = dkGuess_(name);
    var v = {
      name: name, zone: rec.zone === undefined ? (o ? o.zone : g.zone) : rec.zone, lane: rec.lane || (o ? o.lane : g.lane),
      status: DK_STATUS_.indexOf(rec.status) > -1 ? rec.status : (o ? o.status : 'Ada'),
      expiry: rec.expiry || '', price: rec.price === '' || rec.price == null ? '' : rec.price,
      brand: rec.brand || '', note: rec.note || '', kind: rec.kind === 'Sekali' ? 'Sekali' : (o ? o.kind : 'Tetap'),
      cart: o ? o.cart : '', updated: dkStamp_(), by: CURRENT_WHO_
    };
    if (v.kind === 'Tetap' && !v.zone) v.zone = g.zone;
    if (v.status === 'Ada') v.cart = '';
    if (o) { v.id = o.id; modWriteObj_('dapur', findRow_(getSheet_(modCfg_('dapur')), o.id), v); return { success: true, id: o.id }; }
    var id = modInsert_('dapur', v);
    if (v.kind === 'Sekali' || v.status !== 'Ada') tgFeed_('shopAdd', name);
    return { success: true, id: id };
  });
}

function dapurDelete(id) {
  return write_(function () { return buangRekod_(modCfg_('dapur'), String(id)); });
}

// Tambah ke Senarai Beli (asing dengan koma)
function dapurBeli(text) {
  return write_(function () {
    var res = { baru: [], tanda: [], ada: [] };
    String(text || '').split(/[,\n]+/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 30).forEach(function (t) {
      res[dkSekali_(t)].push(dkName_(t));
    });
    return { success: true, res: res };
  });
}

// Selepas membeli, tarikh luput lama tidak lagi sah. App meminta tarikh baharu bagi barang yang pernah ada
// tarikh luput dan barang dalam Chiller / Freezer.
function dkTanya_(list, i) {
  if (!i.expiry && i.zone !== 'Chiller' && i.zone !== 'Freezer') return;
  if (!list.some(function (x) { return x.id === i.id; })) list.push({ id: i.id, name: i.name, zone: i.zone, ada: !!i.expiry });
}
function dkTanyaSusun_(list) { return list.filter(function (x) { return x.ada; }).concat(list.filter(function (x) { return !x.ada; })).slice(0, 30); }
function dapurLuput(items) {
  return write_(function () {
    var n = 0, rows = {};
    modRows_('dapur').forEach(function (o) { rows[o.id] = o; });
    (Array.isArray(items) ? items : []).slice(0, 40).forEach(function (x) {
      var o = x && rows[x.id], d = x && normDate_(x.expiry, tz_());
      if (!o || !d) return;
      parseDateKey_(d);
      dkPatch_(o, { expiry: d }); n++;
    });
    return { success: true, n: n };
  });
}

// Tanda troli yang disimpan dalam telefon ketika isyarat lemah, dihantar sekali gus.
// Barang yang sudah dipadam atau sudah siap dibeli oleh pasangan diabaikan.
function dapurTroli(items) {
  return write_(function () {
    var rows = {}, n = 0;
    dkBeli_(dkRows_()).forEach(function (o) { rows[o.id] = o; });
    (Array.isArray(items) ? items : []).slice(0, 200).forEach(function (x) {
      var o = x && rows[x.id], c = x && x.cart ? 'Ya' : '';
      if (!o || o.cart === c) return;
      dkPatch_(o, { cart: c }); n++;
    });
    return { success: true, n: n };
  });
}

// Selesai Beli: barang tetap dalam troli -> Ada; item sekali dalam troli dipadam; belanja direkod ke Bajet (kategori Dapur)
function dapurSelesai(p) {
  return write_(function () {
    p = p || {};
    var rows = dkRows_(), cart = dkBeli_(rows).filter(function (i) { return i.cart === 'Ya'; });
    if (!cart.length) throw new Error('Tiada barang dalam troli. Tanda barang yang sudah diambil dahulu.');
    var amount = Number(p.amount);
    if (p.amount !== '' && p.amount != null && (!isFinite(amount) || amount < 0)) throw new Error('Jumlah resit tidak sah.');
    var store = str_(p.store, 60) || 'Pasar raya';
    var tanya = [];
    cart.filter(function (i) { return i.kind !== 'Sekali'; }).forEach(function (i) { dkTanya_(tanya, i); dkPatch_(i, { status: 'Ada', cart: '', expiry: '' }); });
    dkDeleteIds_(cart.filter(function (i) { return i.kind === 'Sekali'; }).map(function (i) { return i.id; }));
    var txn = '';
    if (amount > 0) {
      var who = PIN_WHO_.indexOf(CURRENT_WHO_) > -1 ? CURRENT_WHO_ : 'Suami';
      txn = modInsert_('belanja', {
        date: p.date || todayKey_(), amount: amount, category: 'Dapur', note: store, who: who,
        items: cart.map(function (i) { return i.name + (i.brand ? ' (' + i.brand + ')' : ''); }).join('\n'),
        type: 'Perbelanjaan', pocket: 'Bersama', account: p.account || defaultAccount_(who)
      });
    }
    tgFeed_('dkSelesai', store + (amount > 0 ? ', RM ' + amount.toFixed(2) : '') + ' (' + cart.length + ' barang)');
    return { success: true, count: cart.length, txn: txn, luput: dkTanyaSusun_(tanya) };
  });
}

// Rekod & bajet dapur bagi tempoh gaji semasa
function dapurRekod() {
  return api_(function () {
    var today = todayKey_(), per = budgetPeriod_(today, payDates_());
    var tx = modRows_('belanja').filter(function (t) { return txType_(t) === 'Perbelanjaan' && t.category === 'Dapur'; })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var cur = tx.filter(function (t) { return t.date >= per.start && t.date <= per.end; });
    var spent = r2_(cur.reduce(function (s, t) { return s + (Number(t.amount) || 0); }, 0));
    var stores = {};
    cur.forEach(function (t) { var k = String(t.note || 'Lain-lain').trim() || 'Lain-lain'; stores[k] = r2_((stores[k] || 0) + (Number(t.amount) || 0)); });
    var byStore = Object.keys(stores).map(function (k) { return { store: k, amount: stores[k] }; }).sort(function (a, b) { return b.amount - a.amount; });
    var limit = 0;
    modRows_('bajet').forEach(function (b) { if (b.category === 'Dapur') limit += Number(b.limit) || 0; });
    return { success: true, period: per, spent: spent, limit: r2_(limit), byStore: byStore,
             history: tx.slice(0, 40).map(function (t) { return { id: t.id, date: t.date, store: t.note, amount: Number(t.amount) || 0, who: t.who, items: t.items }; }) };
  });
}

function dapurHad(limit) {
  return write_(function () {
    var n = Number(limit);
    if (!isFinite(n) || n < 0) throw new Error('Had bajet tidak sah.');
    var sh = getSheet_(modCfg_('bajet')), row = 0;
    modRows_('bajet').forEach(function (b) { if (b.category === 'Dapur' && !row) row = findRow_(sh, b.id); });
    if (row) modWriteObj_('bajet', row, { id: String(sh.getRange(row, 1).getValue()), category: 'Dapur', limit: n });
    else modInsert_('bajet', { category: 'Dapur', limit: n });
    return { success: true };
  });
}

// ---------- Mesej Telegram DapurKu ----------
function dkEsc_(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function dkRm_(n) { return 'RM ' + (Number(n) || 0).toFixed(2); }

function dkMsgBeli_(rows) {
  var list = dkBeli_(rows);
  if (!list.length) return '🛒 <b>Senarai Beli</b>\nSenarai kosong. Semua barang ada.';
  var out = ['🛒 <b>Senarai Beli Dapur</b> (' + list.length + ' barang)'], total = 0;
  DK_LANES_.forEach(function (lane) {
    var l = list.filter(function (i) { return (DK_LANES_.indexOf(i.lane) > -1 ? i.lane : DK_LANES_[2]) === lane; });
    if (!l.length) return;
    out.push('\n<b>' + ({ 'Barang Basah & Sejuk': '🥩', 'Sayur & Buah': '🥬', 'Barang Kering & Sos': '🥫', 'Pencuci & Keperluan': '🧴' })[lane] + ' ' + dkEsc_(lane) + '</b>');
    l.forEach(function (i) {
      total += Number(i.price) || 0;
      var extra = [i.brand, i.note].filter(Boolean).join(', ');
      out.push((i.cart === 'Ya' ? '☑️ ' : '▫️ ') + dkEsc_(i.name) + (i.status === 'Sikit' ? ' <i>(tinggal sikit)</i>' : '') +
        (extra ? ' — <i>' + dkEsc_(extra) + '</i>' : '') + (i.price ? ' <code>' + dkRm_(i.price) + '</code>' : ''));
    });
  });
  if (total) out.push('\n💰 Anggaran: <b>' + dkRm_(total) + '</b>');
  return out.join('\n');
}

function dkMsgLuput_(rows) {
  var list = dkGuna_(rows, todayKey_());
  if (!list.length) return '✅ <b>Guna Dulu</b>\nTiada barang yang hampir luput.';
  var out = ['⏰ <b>Guna Dulu (3 hari)</b>'];
  list.forEach(function (i) {
    out.push('• ' + dkEsc_(i.name) + ' <i>(' + dkEsc_(i.zone || '-') + ')</i> — ' +
      (i.days < 0 ? '<b>sudah luput ' + (-i.days) + ' hari</b>' : i.days === 0 ? '<b>luput hari ini</b>' : i.days === 1 ? 'luput esok' : 'luput ' + i.days + ' hari lagi'));
  });
  return out.join('\n');
}

function dkMsgMenu_(menu, rows) {
  if (!menu.length) return '🍽️ <b>Menu Minggu</b>\nMenu belum diisi.';
  var stock = rows.filter(function (i) { return i.kind !== 'Sekali' && i.status !== 'Habis'; }).map(function (i) { return i.name.toLowerCase(); });
  var out = ['🍽️ <b>Menu Minggu Ini</b>'];
  DAYS_MY_.forEach(function (d) {
    var l = menu.filter(function (m) { return m.day === d; });
    if (!l.length) return;
    out.push('\n<b>' + d + '</b>');
    ['Tengah Hari', 'Malam'].forEach(function (w) {
      l.filter(function (m) { return (m.meal === 'Malam' ? 'Malam' : 'Tengah Hari') === w; }).forEach(function (m) {
        var miss = splitList_(m.ingredients).filter(function (g) { return !inStock_(g, stock); });
        out.push((w === 'Malam' ? '🌙 ' : '☀️ ') + dkEsc_(m.dish) + (miss.length ? ' <i>(perlu beli: ' + dkEsc_(miss.join(', ')) + ')</i>' : ''));
      });
    });
  });
  return out.join('\n');
}

// Hantar ke group keluarga (atau sembang peribadi pengguna jika group belum disambung)
function dapurHantar(kind) {
  return api_(function () {
    if (!prop_('TELEGRAM_BOT_TOKEN')) throw new Error('Bot Telegram belum disediakan. Buka Lagi > Bot Telegram & notifikasi.');
    var to = prop_('TG_GROUP') || prop_('TG_CHAT_' + String(CURRENT_WHO_).toUpperCase());
    if (!to) throw new Error('Sambungkan group keluarga atau Telegram anda dahulu (Lagi > Bot Telegram & notifikasi).');
    var rows = dkRows_(), text;
    if (kind === 'luput') text = dkMsgLuput_(rows);
    else if (kind === 'menu') text = dkMsgMenu_(modRows_('menu'), rows);
    else text = dkMsgBeli_(rows);
    text += '\n\n<i>Dihantar oleh ' + dkEsc_(CURRENT_WHO_) + '</i>';
    var r = tgSend_(to, text.substring(0, 4000), null, true);
    if (!r.ok) throw new Error('Telegram menolak mesej: ' + (r.description || 'ralat tidak diketahui'));
    return { success: true, to: prop_('TG_GROUP') ? 'group' : 'peribadi', text: text };
  });
}

// ==========================================
// TARIKH: SEMUA TARIKH DARI SEMUA BAHAGIAN
// ==========================================
// Paparan gabungan; setiap tarikh kekal disimpan dalam modul asalnya (tiada data berganda).

var TARIKH_BAH_ = { temujanji: 'Kesihatan', tugasan: 'Tugasan', bil: 'Bil', hutang: 'Ansuran', kereta: 'Kenderaan', kenderaan: 'Kenderaan', dokumen: 'Dokumen',
                    keluarga: 'Keluarga', anak: 'Keluarga', sekolah: 'Sekolah', rumah: 'Rumah', aset: 'Rumah' };
function tarikhBah_(key, o) {
  if (key !== 'penting') return TARIKH_BAH_[key] || 'Lain-lain';
  if (/Vaksin|Temujanji|Kesihatan/.test(o.category)) return 'Kesihatan';
  if (o.category === 'Road Tax' || o.category === 'Insurans') return 'Kenderaan';
  if (o.category === 'Bil') return 'Bil';
  return 'Lain-lain';
}
function tarikhWho_(key, o) {
  var w = { tugasan: o.owner === 'Bergilir' ? o.turn : o.owner, bil: o.payer, penting: o.who, temujanji: o.who, dokumen: o.holder, sekolah: o.manager }[key] || '';   // kenderaan: ke group (Q7)
  return w === 'Suami' || w === 'Isteri' ? w : '';
}

// Pindahan sekali: Hari Lahir dalam Tarikh Penting -> Takwim Keluarga
function tarikhMigrate_() {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('TARIKH_V1')) return;
  withLock_(30000, function () {
    if (P.getProperty('TARIKH_V1')) return;
    var moved = [];
    modRows_('penting').forEach(function (o) {
      if (o.category !== 'Hari Lahir' || !o.date) return;
      modInsert_('keluarga', { name: o.title.replace(/^hari (lahir|jadi)\s*/i, '') || o.title, occasion: 'Hari Lahir', relation: 'Lain-lain',
                               side: 'Keluarga Kita', remind: o.remind === '' ? 7 : o.remind, date: o.date, note: o.note });
      moved.push(o.id);
    });
    var sh = getSheet_(modCfg_('penting'));
    moved.map(function (id) { return findRow_(sh, id); }).filter(Boolean).sort(function (a, b) { return b - a; })
      .forEach(function (r) { sh.deleteRow(r); });
    P.setProperty('TARIKH_V1', dkStamp_() + ' (' + moved.length + ' hari lahir)');
  });
}

// Semua tarikh yang belum selesai. notify = hari ringkasan harian memaklumkannya (corak A1/A2).
function tarikhAll_(today) {
  tarikhMigrate_();
  anakMigrate_();
  try { kdMigrate_(); } catch (eK) {}
  var out = [];
  var mk = function (key, o, date, title, sub) {
    var remind = Number(o.remind === '' || o.remind == null ? 7 : o.remind);
    if (!isFinite(remind) || remind < 0) remind = 7;
    var days = diffDays_(today, date);
    return { mod: key, id: o.id, sub: sub || '', title: title, date: date, days: days, remind: remind,
             bah: tarikhBah_(key, o), who: tarikhWho_(key, o), notify: days === remind || days <= 1, rec: o };
  };
  DUE_MODULES_.forEach(function (key) {
    var m = MODULES_[key];
    modRows_(key).forEach(function (o) {
      if (key === 'kereta') {   // road tax dan insurans sebagai dua tarikh berasingan
        [['roadTax', 'Road tax'], ['insurance', 'Insurans']].forEach(function (p) {
          if (o[p[0]]) out.push(mk(key, o, o[p[0]], o.name + (o.plate ? ' (' + o.plate + ')' : '') + ': ' + p[1], p[0]));
        });
        return;
      }
      if (!o.dueDate) return;
      out.push(mk(key, o, o.dueDate, m.titleOf(o)));
    });
  });
  // Q2: simpanan bulanan diingatkan mulai hari gaji sehingga disimpan dalam tempoh gaji itu
  try {
    var per = budgetPeriod_(today, payDates_());
    tabungState_(per).forEach(function (t) {
      if (!(t.monthly > 0) || t.reached || t.inPeriod >= t.monthly) return;
      var left = r2_(t.monthly - t.inPeriod);
      out.push({ mod: 'tabung', id: t.id, sub: '', title: 'Simpan RM ' + left.toFixed(2) + ' ke ' + t.title, date: per.start,
                 days: diffDays_(today, per.start), remind: 0, bah: 'Simpanan', who: t.owner === 'Suami' || t.owner === 'Isteri' ? t.owner : '',
                 notify: true, rec: t.rec });
    });
  } catch (eT) { console.error('tabung tarikh', eT); }
  // Kesihatan Q2: vaksin seterusnya bagi setiap anak (perlu diambil / tertunggak)
  try {
    ksVaksin_(today).forEach(function (a) {
      var due = a.doses.filter(function (d) { return (d.st === 'perlu' || d.st === 'tertunggak' || (d.st === 'akan' && d.days <= 14)) && !d.sek; });
      if (!due.length) return;
      var dt = due[0].due, same = due.filter(function (d) { return d.due === dt; }), dd = diffDays_(today, dt);
      out.push({ mod: 'vaksin', id: a.id, sub: '', title: '💉 Vaksin ' + a.name + ': ' + same.map(function (d) { return d.n; }).join(' + ') + (due.length > same.length ? ' (+' + (due.length - same.length) + ' lagi)' : ''),
                 date: dt, days: dd, remind: 14, bah: 'Kesihatan', who: '', notify: dd === 7 || dd === 0 || (dd < 0 && dd % 7 === 0), rec: { id: a.id, name: a.name } });
    });
  } catch (eV) { console.error('vaksin tarikh', eV); }
  // Lauk anak: perlu dihabiskan hari ini / esok (atau sudah tamat tempoh)
  try {
    modRows_('laukAnak').forEach(function (o) {
      if (o.status !== 'Ada' || !o.useBy) return;
      var dd = diffDays_(today, o.useBy);
      if (dd > 1) return;
      out.push({ mod: 'laukAnak', id: o.id, sub: '', title: '🍼 ' + o.name + (o.portions ? ' (' + o.portions + ' bekas)' : '') + (o.child ? ' · ' + o.child : '') + (dd < 0 ? ' sudah tamat tempoh' : dd === 0 ? ' guna hari ini' : ' guna sebelum esok'),
                 date: o.useBy, days: dd, remind: 1, bah: 'Dapur', who: '', notify: dd === 1 || dd === 0, rec: { id: o.id, name: o.name } });
    });
  } catch (eL) { console.error('lauk tarikh', eL); }
  // Perjalanan akan datang: ingatkan 3 hari awal, sehari awal dan pada hari bertolak
  try {
    modRows_('jalan').forEach(function (o) {
      if (!o.start || o.start < today) return;
      var j = jalanKemas_(o), dd = diffDays_(today, o.start), baki = j.n - j.siap;
      out.push({ mod: 'jalan', id: o.id, sub: '', title: '🧳 ' + o.title + (baki ? ': ' + baki + ' perkara belum siap' : ': semua sudah siap'),
                 date: o.start, days: dd, remind: 3, bah: 'Keluarga', who: '', notify: dd === 3 || dd <= 1, rec: { id: o.id, name: o.title } });
    });
  } catch (eJ) { console.error('jalan tarikh', eJ); }
  // Bajet Q9: bayar penuh kad kredit sebelum tarikh akhir
  try {
    var kads = modRows_('akaun').filter(function (a) { return a.kind === 'Kad kredit' && Number(a.stmtDay) > 0; });
    if (kads.length) {
      var tx = modRows_('belanja');
      kads.forEach(function (a) {
        var bal = computeBudget_({ today: today, per: { start: today, end: today }, txns: tx, accounts: [a], me: '' }).accounts[0].balance;
        var ki = kadInfo_(a, bal, tx, today);
        if (!(ki.perlu > 0) || !ki.due) return;
        var dd = diffDays_(today, ki.due);
        out.push({ mod: 'kad', id: a.id, sub: '', title: '💳 Bayar penuh kad ' + a.name + ' RM ' + ki.perlu.toFixed(2), date: ki.due, days: dd, remind: 3, bah: 'Bil',
                   who: a.owner === 'Suami' || a.owner === 'Isteri' ? a.owner : '', notify: dd === 3 || dd <= 1, rec: { id: a.id, name: a.name, perlu: ki.perlu } });
      });
    }
  } catch (eK2) { console.error('kad tarikh', eK2); }
  // Q12: timbang & ukur ikut umur (<2 thn: bulanan, 2–5 thn: 3 bulan, >5 thn: 6 bulan)
  try {
    var tm = modRows_('tumbesaran');
    modRows_('anak').forEach(function (a) {
      if (!a.birth || a.ageM === '' || a.ageM < 0 || a.ageM >= 228) return;
      var iv = tbInterval_(a.ageM), nm = String(a.name).toLowerCase();
      var last = tm.filter(function (r) { return String(r.child).toLowerCase() === nm && r.date; }).map(function (r) { return r.date; }).sort().pop() || '';
      var next = last ? addMonths_(last, iv) : today, days = diffDays_(today, next);
      out.push({ mod: 'tumbesaran', id: a.id, sub: '', title: '📏 Timbang & ukur ' + a.name, date: next, days: days, remind: 3, bah: 'Keluarga', who: '',
                 notify: days === 3 || days === 0, rec: { id: a.id, name: a.name } });
    });
  } catch (eG) { console.error('tumbesaran tarikh', eG); }
  out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  return out;
}

// ---------- SEKOLAH: daftar anak, tempat, jadual minggu ----------
// Pindahan sekali: nama anak daripada Sekolah & Tumbesaran -> daftar Anak; hari lahir anak dalam
// Takwim Keluarga digabungkan ke daftar Anak; rekod Sekolah jenis "Jadual" -> "Lain-lain".
function anakMigrate_() {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('ANAK_V1')) return;
  withLock_(30000, function () {
    if (P.getProperty('ANAK_V1')) return;
    var kids = {}, order = [];
    var add = function (n) { n = str_(n, 50); var k = n.toLowerCase(); if (n && !kids[k]) { kids[k] = { name: n, birth: '', remind: '' }; order.push(k); } };
    modRows_('anak').forEach(function (o) { kids[o.name.toLowerCase()] = { existing: true }; });
    modRows_('sekolah').forEach(function (o) { add(o.child); });
    modRows_('tumbesaran').forEach(function (o) { add(o.child); });
    // Takwim Keluarga: hari lahir dengan hubungan "Anak"
    var ksh = getSheet_(modCfg_('keluarga')), drop = [];
    modRows_('keluarga').forEach(function (o) {
      if (o.relation !== 'Anak' || o.occasion !== 'Hari Lahir') return;
      var k = o.name.toLowerCase();
      if (!kids[k]) { kids[k] = { name: o.name }; order.push(k); }
      if (kids[k].existing) return;
      kids[k].birth = o.date; kids[k].remind = o.remind; kids[k].note = o.note;
      drop.push(o.id);
    });
    order.forEach(function (k) { var x = kids[k]; if (!x.existing) modInsert_('anak', { name: x.name, birth: x.birth || '', remind: x.remind === '' || x.remind == null ? 7 : x.remind, note: x.note || '' }); });
    drop.map(function (id) { return findRow_(ksh, id); }).filter(Boolean).sort(function (a, b) { return b - a; }).forEach(function (r) { ksh.deleteRow(r); });
    // Jenis "Jadual" -> "Lain-lain"
    var ssh = getSheet_(modCfg_('sekolah'));
    modRows_('sekolah').forEach(function (o) {
      if (o.type !== 'Jadual') return;
      var row = findRow_(ssh, o.id); if (!row) return;
      o.type = 'Lain-lain'; modWriteObj_('sekolah', row, o);
    });
    P.setProperty('ANAK_V1', dkStamp_() + ' (' + order.length + ' anak, ' + drop.length + ' dari Takwim)');
  });
}

// ---------- TAKWIM: muat naik gambar/PDF takwim, baca tarikh & acara ----------
function takwimFolder_() {
  var id = prop_('TAKWIM_FOLDER_ID'), folder = null;
  if (id) { try { folder = DriveApp.getFolderById(id); if (folder.isTrashed()) folder = null; } catch (e) { folder = null; } }
  if (!folder) {
    folder = DriveApp.createFolder('Hub Rumah Tangga - Takwim');
    PropertiesService.getScriptProperties().setProperty('TAKWIM_FOLDER_ID', folder.getId());
  }
  return folder;
}

var TK_CUTI_RE_ = /cuti|hari raya|aidil|tahun baru|deepavali|krismas|christmas|thaipusam|wesak|maal hijrah|awal muharram|maulidur|maulid|merdeka|hari malaysia|hari pekerja|nuzul|keputeraan|cny|cina|cuti penggal|cuti pertengahan|cuti akhir|holiday|school break/i;
var TK_HARI_RE_ = /\b(isnin|selasa|rabu|khamis|jumaat|sabtu|ahad|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)\b/gi;

// Teks OCR -> senarai acara { start, end, title, kind }. Disemak pengguna sebelum disimpan.
function tkParse_(text, refYear) {
  var MON = MONTH_RE_, lines = String(text || '').split(/\r?\n/);
  var yc = {};
  (String(text).match(/\b20\d{2}\b/g) || []).forEach(function (y) { yc[y] = (yc[y] || 0) + 1; });
  var defY = Number(Object.keys(yc).sort(function (a, b) { return yc[b] - yc[a]; })[0]) || refYear;
  var key = function (y, m, d) {
    y = Number(y); if (y < 100) y += 2000;
    if (!(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return '';
    var dt = new Date(y, m - 1, d);
    if (dt.getMonth() !== m - 1) return '';
    return y + '-' + pad2_(m) + '-' + pad2_(d);
  };
  var SEP = '\\s*(?:-|–|—|~|hingga|sehingga|sampai|to|until)\\s*';
  var rxTR = new RegExp('(\\d{1,2})(?:\\s*' + MON + ')?(?:\\s*(\\d{4}))?' + SEP + '(\\d{1,2})\\s*' + MON + '(?:\\s*(\\d{4}))?', 'i');
  var rxNR = new RegExp('(\\d{1,2})[./-](\\d{1,2})(?:[./-](\\d{2,4}))?' + SEP + '(\\d{1,2})[./-](\\d{1,2})[./-](\\d{2,4})');
  var rxT = new RegExp('(\\d{1,2})\\s*' + MON + '(?:\\s*(\\d{4}))?', 'gi');
  var rxN = /(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/g;
  var out = [], prevTitle = '';
  var clean = function (t) {
    return t.replace(TK_HARI_RE_, ' ').replace(/\b(hingga|sehingga|sampai|tarikh|date)\b/gi, ' ')
      .replace(/[|•·*_()\[\]:;]+/g, ' ').replace(/^\s*[\d.\-–)]+\s+/, '').replace(/\s+/g, ' ').replace(/^[\s,.\-–]+|[\s,.\-–]+$/g, '').trim();
  };
  lines.forEach(function (raw, idx) {
    var L = String(raw).replace(/\s+/g, ' ').trim();
    if (!L) return;
    var start = '', end = '', m, rest = L;
    if ((m = rxTR.exec(L))) {
      var m2 = MONTH_MAP_[m[5].toLowerCase()], y2 = Number(m[6] || m[3] || defY);
      var m1 = m[2] ? MONTH_MAP_[m[2].toLowerCase()] : m2, y1 = Number(m[3] || (m1 > m2 ? y2 - 1 : y2));
      start = key(y1, m1, +m[1]); end = key(y2, m2, +m[4]); rest = L.replace(m[0], ' ');
    } else if ((m = rxNR.exec(L))) {
      var yb = Number(m[6]), ya = m[3] ? Number(m[3]) : yb;
      start = key(ya, +m[2], +m[1]); end = key(yb, +m[5], +m[4]); rest = L.replace(m[0], ' ');
    } else {
      var toks = [], t;
      rxT.lastIndex = 0; while ((t = rxT.exec(L))) toks.push({ i: t.index, s: t[0], k: key(t[3] || defY, MONTH_MAP_[t[2].toLowerCase()], +t[1]) });
      rxN.lastIndex = 0; while ((t = rxN.exec(L))) toks.push({ i: t.index, s: t[0], k: key(t[3], +t[2], +t[1]) });
      toks = toks.filter(function (x) { return x.k; }).sort(function (a, b) { return a.i - b.i; });
      if (toks.length) {
        start = toks[0].k; rest = L.replace(toks[0].s, ' ');
        if (toks[1] && toks[1].k > start && diffDays_(start, toks[1].k) <= 90) { end = toks[1].k; rest = rest.replace(toks[1].s, ' '); }
      }
    }
    if (!start) { var c0 = clean(L); if (/[a-z]{3,}/i.test(c0) && c0.length <= 80) prevTitle = c0; return; }
    if (end && end < start) end = '';
    if (end === start) end = '';
    var y0 = Number(start.substring(0, 4));
    if (y0 < refYear - 1 || y0 > refYear + 2) return;
    var title = clean(rest);
    if (!/[a-z]{3,}/i.test(title)) {
      var nx = lines[idx + 1] ? clean(String(lines[idx + 1])) : '';
      title = prevTitle || (/[a-z]{3,}/i.test(nx) && !rxT.test(nx) ? nx : '');
      rxT.lastIndex = 0;
    }
    prevTitle = '';
    if (!title) title = 'Acara sekolah';
    title = smartCase_(str_(title, 120));
    // Cuti: perkataan "cuti"/holiday, atau nama cuti umum yang bukan acara sambutan di sekolah
    var cuti = /\bcuti\b|holiday|school break/i.test(title) || (TK_CUTI_RE_.test(title) && !/sambutan|majlis|program|aktiviti|konsert|pertandingan|hari sukan/i.test(title));
    out.push({ start: start, end: end, title: title, kind: cuti ? 'Cuti' : 'Aktiviti' });
  });
  var seen = {};
  return out.filter(function (e) { var k = e.start + '|' + e.title.toLowerCase(); if (seen[k]) return false; seen[k] = true; return true; })
    .sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; });
}

function takwimScan(b64, mime) {
  return api_(function () {
    var s = String(b64 || '');
    if (!s) throw new Error('Tiada fail.');
    if (s.length > 12000000) throw new Error('Fail terlalu besar (had lebih kurang 8 MB).');
    mime = String(mime || '');
    if (!/^image\/(png|jpe?g|webp|gif)$/i.test(mime) && mime !== 'application/pdf') mime = 'image/jpeg';
    var text = ocrImage_(s, mime);
    var url = '';
    try {
      var f = takwimFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(s), mime,
        'Takwim ' + todayKey_() + (mime === 'application/pdf' ? '.pdf' : '.jpg')));
      url = f.getUrl();
    } catch (e) {}
    var ev = tkParse_(text, Number(todayKey_().substring(0, 4)));
    return { success: true, events: ev, fileUrl: url, rawText: String(text || '').substring(0, 6000) };
  });
}

// Simpan fail takwim (PDF kalendar yang sudah dibaca dalam pelayar) ke folder Drive peribadi
function takwimFail(b64, mime) {
  return api_(function () {
    var s = String(b64 || '');
    if (!s || s.length > 12000000) throw new Error('Fail tidak sah atau terlalu besar.');
    mime = mime === 'application/pdf' ? mime : 'image/jpeg';
    var f = takwimFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(s), mime, 'Takwim ' + todayKey_() + (mime === 'application/pdf' ? '.pdf' : '.jpg')));
    return { success: true, fileUrl: f.getUrl() };
  });
}

// Simpan acara takwim yang dipilih sebagai rekod Sekolah untuk anak-anak di tempat itu
function takwimSave(p) {
  return write_(function () {
    p = p || {};
    var place = modRows_('tempat').filter(function (t) { return t.name === p.place; })[0];
    if (!place) throw new Error('Pilih tempat (tadika / sekolah) dahulu.');
    var kids = String(place.children || '').split(/\s*,\s*/).filter(Boolean);
    if (!kids.length) throw new Error('Tandakan anak yang bersekolah di ' + place.name + ' dahulu (edit Tempat).');
    var child = kids.join(' & ').substring(0, 50);
    var have = {};
    modRows_('sekolah').forEach(function (o) { if (o.place === place.name) have[o.date + '|' + String(o.title).toLowerCase()] = true; });
    var added = 0, skipped = 0;
    (p.events || []).slice(0, 150).forEach(function (e) {
      var st = e.start ? normDate_(e.start, tz_()) : '';
      if (!st || !e.title) { skipped++; return; }
      var k = st + '|' + String(e.title).toLowerCase();
      if (have[k]) { skipped++; return; }
      have[k] = true;
      var en = e.end ? normDate_(e.end, tz_()) : '';
      modInsert_('sekolah', { child: child, type: e.kind === 'Cuti' ? 'Cuti' : 'Aktiviti', title: str_(e.title, 120), date: st,
                              endDate: en && en > st ? en : '', amount: '', status: 'pending', note: 'Dari takwim' + (p.fileUrl ? ' ' + p.fileUrl : ''),
                              remind: e.kind === 'Cuti' ? '' : (e.remind !== null && e.remind !== undefined && e.remind !== '' && isFinite(Number(e.remind)) ? Math.max(0, Math.min(30, Number(e.remind))) : 5),
                              repeat: 'Sekali', manager: 'Bersama', place: place.name });
      added++;
    });
    return { success: true, added: added, skipped: skipped };
  });
}

function sekolahData() {
  return api_(function () {
    anakMigrate_();
    return { success: true, today: todayKey_(), anak: modRows_('anak'), tempat: modRows_('tempat'),
             jadual: modRows_('jadual'), rekod: modRows_('sekolah') };
  });
}

// Selesai: rekod belanja (jika ada jumlah) ke Bajet kategori Pendidikan; rekod berulang maju ke kitaran seterusnya
function sekolahSelesai(id, p) {
  return write_(function () {
    p = p || {};
    var sh = getSheet_(modCfg_('sekolah')), row = findRow_(sh, id);
    if (!row) throw new Error('Rekod tidak dijumpai.');
    var o = modFindObj_('sekolah', id), dkey = p.date ? normDate_(p.date, tz_()) : todayKey_();
    parseDateKey_(dkey);
    var amt = p.amount === '' || p.amount == null ? 0 : Number(p.amount);
    if (!isFinite(amt) || amt < 0) throw new Error('Jumlah tidak sah.');
    var txn = '';
    if (amt > 0) {
      var who = PIN_WHO_.indexOf(CURRENT_WHO_) > -1 ? CURRENT_WHO_ : 'Suami';
      txn = modInsert_('belanja', { date: dkey, amount: amt, category: 'Pendidikan', note: o.title + ' (' + o.child + ')', who: who,
                                    type: 'Perbelanjaan', pocket: 'Bersama', account: p.account || defaultAccount_(who) });
    }
    var step = SK_ULANG_BULAN_[o.repeat];
    if (step && o.date) {
      var next = addMonths_(o.date, step), n = 0;
      while (next <= dkey && n++ < 60) next = addMonths_(next, step);
      o.date = next; o.status = 'pending';
    } else {
      o.status = 'completed';
    }
    modWriteObj_('sekolah', row, o);
    return { success: true, next: step ? o.date : '', txn: txn };
  });
}

// Esok bawa: jadual minggu hari esok + rekod Barang Dibawa / Aktiviti bertarikh esok
function esokBawa_(today) {
  var tom = addDays_(today, 1), dt = parseDateKey_(tom), day = DAYS_MY_[(dt.getDay() + 6) % 7], out = [];
  var rek = modRows_('sekolah');
  var cuti = rek.filter(function (o) { return o.type === 'Cuti' && o.date && o.date <= tom && (o.endDate || o.date) >= tom; });
  var kids = function (s) { return String(s || '').split(/\s*[&,]\s*/); };
  var bercuti = function (j) {
    return cuti.some(function (c) { return j.place ? c.place === j.place : kids(c.child).indexOf(j.child) > -1; });
  };
  modRows_('jadual').forEach(function (j) { if (j.day === day && !bercuti(j)) out.push({ child: j.child, item: j.item, place: j.place }); });
  rek.forEach(function (o) {
    if (o.status !== 'completed' && o.date === tom && (o.type === 'Barang Dibawa' || o.type === 'Aktiviti')) out.push({ child: o.child, item: o.title, place: o.place });
  });
  out.sort(function (a, b) { return String(a.child).localeCompare(String(b.child)); });
  return { day: day, date: tom, items: out };
}

// Dipanggil oleh telegramPoll setiap minit: hantar "Esok bawa" sekali sehari pada jam yang ditetapkan
function esokBawaTick_() {
  var P = PropertiesService.getScriptProperties(), today = todayKey_();
  if (P.getProperty('ESOK_SENT') === today) return;
  var at = prop_('ESOK_TIME') || '20:30';
  if (at === 'off' || fmt_(new Date(), 'HH:mm') < at) return;
  P.setProperty('ESOK_SENT', today);
  var e = esokBawa_(today);
  if (!e.items.length) return;
  var esc = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var by = {}, names = [];
  e.items.forEach(function (x) { if (!by[x.child]) { by[x.child] = []; names.push(x.child); } by[x.child].push(x); });
  var text = '🎒 <b>Esok bawa</b> (' + e.day + ')\n' + names.map(function (n) {
    return '\n<b>' + esc(n) + '</b>\n' + by[n].map(function (x) { return '• ' + esc(x.item) + (x.place ? ' <i>(' + esc(x.place) + ')</i>' : ''); }).join('\n');
  }).join('\n');
  var targets = prop_('TG_GROUP') ? [prop_('TG_GROUP')] : ['TG_CHAT_SUAMI', 'TG_CHAT_ISTERI'].map(prop_).filter(Boolean);
  targets.forEach(function (c) { try { tgSend_(c, text, null, true); } catch (er) { console.error('esokBawa', er); } });
}

function tarikhList() {
  return api_(function () { return { success: true, today: todayKey_(), items: tarikhAll_(todayKey_()) }; });
}

// ==========================================
// HALAMAN HARI INI
// ==========================================

function dashboardData_() {
  var today = todayKey_();
  try { bilMigrate_(); autoDebitRun_(); } catch (eA) { console.error('autoDebit', eA); }
  // Tarikh dari semua bahagian yang sudah masuk tempoh peringatan (tugasan dipaparkan berasingan di Hari Ini)
  var all = tarikhAll_(today);
  var due = all.filter(function (x) { return x.mod !== 'tugasan' && x.days <= x.remind; }).map(function (x) {
    return { mod: x.mod, id: x.id, sub: x.sub || '', title: x.title, date: x.date, days: x.days, bah: x.bah, who: x.who, notify: x.notify,
             child: x.mod === 'tumbesaran' || x.mod === 'vaksin' ? (x.rec || {}).name || '' : '' };
  });

  var dk = dkRows_(), shop = dkBeli_(dk).map(function (i) { return i.name; });
  // "Guna dulu": barang yang masih ada dan luput dalam 3 hari
  var low = dkGuna_(dk, today).map(function (i) { return { name: i.name, days: i.days, zone: i.zone }; });

  var month = today.substring(0, 7), spent = 0, limit = 0;
  modRows_('belanja').forEach(function (o) { if (String(o.date).indexOf(month) === 0) spent += Number(o.amount) || 0; });
  modRows_('bajet').forEach(function (o) { limit += Number(o.limit) || 0; });

  var esok = { items: [] };
  try { esok = esokBawa_(today); } catch (eE) {}
  return { today: today, due: due, tarikhAll: all, esok: esok, shop: { count: shop.length, items: shop.slice(0, 8) }, low: low, meds: [],
           budget: { spent: Math.round(spent * 100) / 100, limit: Math.round(limit * 100) / 100 } };
}

function fetchDashboard() {
  return api_(function () {
    var d = dashboardData_();
    delete d.tarikhAll;   // senarai penuh diambil melalui tarikhList()
    d.success = true;
    return d;
  });
}

// ==========================================
// CARIAN
// ==========================================

function searchAll(q) {
  return api_(function () {
    q = str_(q, 60).toLowerCase();
    if (q.length < 2) throw new Error('Taip sekurang-kurangnya 2 huruf.');
    var hits = [];
    Object.keys(MODULES_).forEach(function (key) {
      var m = MODULES_[key];
      if (key === 'bajet') return;
      modRows_(key).filter(key === 'belanja' ? visibleTxn_ : function () { return true; }).forEach(function (o) {
        var hay = m.fields.filter(function (f) { return !f.hide || f.t !== 'num'; })
          .map(function (f) { return key === 'jalan' && f.k === 'items' ? jalanItems_(o.items).map(function (x) { return x.t; }).join(' ') : o[f.k]; }).join(' ').toLowerCase();
        if (hay.indexOf(q) > -1 && hits.length < 60) hits.push({ mod: key, id: o.id, title: m.titleOf(o), sub: m.title });
      });
    });
    return { success: true, hits: hits };
  });
}

// ==========================================
// SEJARAH AKTIVITI
// ==========================================

function logActivity(modul, tindakan, butiran, who) {
  return write_(function () {
    var sh = getSheet_(LOG_SHEET_);
    // "Oleh" = identiti daripada PIN (tidak boleh dipalsukan dari pelayar)
    appendRow_(LOG_SHEET_, [fmt_(new Date(), 'yyyy-MM-dd HH:mm'), str_(modul, 50), str_(tindakan, 50), str_(butiran, 200), str_(CURRENT_WHO_ || who, 20)]);
    if (sh.getLastRow() > 1200) sh.deleteRows(2, 200);
    return { success: true };
  });
}

function fetchLog() {
  return api_(function () {
    var rows = readRows_(LOG_SHEET_).slice(-120).reverse().map(function (r) {
      return { time: String(r[0]), mod: String(r[1]), action: String(r[2]), detail: String(r[3]), who: String(r[4]) };
    });
    return { success: true, rows: rows };
  });
}

// ==========================================
// PERINGATAN HARIAN (E-MEL / TELEGRAM)
// ==========================================

// Ringkasan harian. who: 'Suami' | 'Isteri' (peribadi, Telegram) atau kosong (e-mel bersama).
// html: true untuk Telegram (tajuk tebal + pautan arahan), false untuk e-mel teks biasa.
// Susunan ikut keutamaan: perlu tindakan, acara, solat, perlu dibeli, stok, bajet. Senarai panjang dipendekkan.
var DG_HARI_ = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
var DG_BULAN_ = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];

function dgRm_(n) {
  var v = (Math.round((Number(n) || 0) * 100) / 100).toFixed(2).split('.');
  return 'RM ' + v[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + v[1];
}
// Senarai nama dipendekkan: "a, b, c dan 5 lagi"
function dgList_(names, max) {
  max = max || 6;
  var shown = names.slice(0, max).join(', ');
  return names.length > max ? shown + ' dan ' + (names.length - max) + ' lagi' : shown;
}

// Model data ringkasan (dikongsi oleh versi teks/e-mel dan versi gambar/Telegram)
var DG_SHARED_ = false;   // true = ringkasan group keluarga (semua orang, tanpa bajet)
function digestModel_(who) {
  var d = dashboardData_(), today = d.today, tomorrow = addDays_(today, 1), dt = parseDateKey_(today);
  var M = { who: who || '', title: DG_HARI_[dt.getDay()] + ', ' + dt.getDate() + ' ' + DG_BULAN_[dt.getMonth()] + ' ' + dt.getFullYear(),
            hijri: '', act: [], events: [], solat: null, shop: null, budget: null };

  var sz = prop_('SOLAT_ZONE'), sd = null, t0 = null;
  try { if (sz) { sd = solatDays_(sz); t0 = sd[0] && sd[0].date === today ? sd[0] : null; } } catch (eS) {}
  if (t0 && t0.hijri) M.hijri = hijriText_(t0.hijri);

  // Perlu tindakan: tugasan (lewat / hari ini / esok) + tarikh akhir modul
  // Corak A1/A2: hari peringatan awal, sehari sebelum, hari itu, kemudian setiap hari jika lewat.
  // Ringkasan peribadi tidak memaparkan tarikh yang khusus untuk pasangan.
  try {
    modRows_('belanja').forEach(function (t) {
      if (t.date === today && / \(auto-debit\)$/.test(t.note || '') && (!who || t.who === who || who === 'Suami')) {
        M.act.push({ days: 0, title: '💳 Auto-debit: ' + String(t.note).replace(/ \(auto-debit\)$/, '') + ' RM ' + (Number(t.amount) || 0).toFixed(2) });
      }
    });
  } catch (eD) {}
  // Peringatan kenderaan dihantar ke group keluarga sahaja (jika group menerima ringkasan)
  var carGrp = !!who && !!prop_('TG_GROUP') && tgDigestTo_() !== 'peribadi';
  d.tarikhAll.forEach(function (x) {
    if (!x.notify) return;
    if (DG_SHARED_ && x.mod === 'tugasan' && tgsOfis_(x.rec)) return;   // kerja ofis tidak dihantar ke group
    if (carGrp && (x.bah === 'Kenderaan' || x.mod === 'rumah' || x.mod === 'aset')) return;   // kenderaan & selenggara rumah: group
    if (who && (x.who === 'Suami' || x.who === 'Isteri') && x.who !== who) return;
    M.act.push({ days: x.days, title: x.title + (!who && (x.who === 'Suami' || x.who === 'Isteri') ? ' (' + x.who + ')' : '') });
  });
  M.act.sort(function (a, b) { return a.days - b.days; });
  M.act.forEach(function (x) { x.tag = x.days < 0 ? 'Lewat ' + (-x.days) + ' hari' : x.days === 0 ? 'Hari ini' : x.days === 1 ? 'Esok' : x.days + ' hari lagi'; x.kind = x.days < 0 ? 'late' : x.days === 0 ? 'today' : 'soon'; });

  // Acara hari ini & esok (acara sendiri dahulu)
  try {
    var start = parseDateKey_(today), end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 2);
    var ev = eventsBetween_('semua', start, end).events;
    [[today, 'Hari ini'], [tomorrow, 'Esok']].forEach(function (p) {
      var seen = {}, list = [];
      ev.filter(function (e) { return e.dateKey === p[0]; }).forEach(function (e) {
        var k = e.id + e.startTimeRaw;
        if (seen[k]) { seen[k].who += '/' + e.owner; return; }
        seen[k] = { t: e.isAllDay ? 'Sepanjang hari' : e.startTime, title: e.title, who: e.owner, raw: e.startTimeRaw || '' };
        list.push(seen[k]);
      });
      if (!list.length) return;
      list.sort(function (a, b) { var am = who && a.who.indexOf(who) > -1 ? 0 : 1, bm = who && b.who.indexOf(who) > -1 ? 0 : 1; return am - bm || String(a.raw).localeCompare(String(b.raw)); });
      list.forEach(function (x) { x.mine = !!who && x.who === who; });
      M.events.push({ day: p[1], items: list });
    });
  } catch (e) {}

  // Waktu solat
  if (t0) {
    var times = [['Subuh', t0.fajr], ['Zohor', t0.dhuhr], ['Asar', t0.asr], ['Maghrib', t0.maghrib], ['Isyak', t0.isha]];
    var now = fmt_(new Date(), 'HH:mm'), next = -1;
    times.forEach(function (x, i) { if (next < 0 && String(x[1]) > now) next = i; });
    var ib = [];
    try { ibadahFrom_(sd).filter(function (x) { return x.days <= 1; }).forEach(function (x) { ib.push((x.days === 0 ? 'Hari ini' : 'Esok') + ': ' + x.title); }); } catch (eI) {}
    M.solat = { zone: sz, times: times, next: next, ibadah: ib };
  }

  if (d.shop.count) M.shop = { count: d.shop.count, items: d.shop.items, more: Math.max(0, d.shop.count - d.shop.items.length) };
  if (who !== 'Isteri' && !DG_SHARED_) {   // Q21: Isteri tidak menerima maklumat bajet; group keluarga pun tidak
    try {
      var bg = budgetCore_(who || 'Suami');
      M.budget = { expense: bg.totals.expense, today: bg.totals.today, mine: bg.totals.mine, hasAcc: bg.accounts.length > 0,
                   daysLeft: bg.period.daysLeft, next: fmt_(parseDateKey_(bg.period.next), 'dd/MM'), boleh: bg.totals.boleh, sehari: bg.totals.sehari };
    } catch (eB) {}
  }
  M.hasContent = !!(M.act.length || M.events.length || M.solat || M.shop || M.budget);   // stok dapur tidak lagi dalam ringkasan
  return M;
}

// Versi teks (e-mel) atau HTML (Telegram, sandaran jika gambar gagal)
function buildDigest_(who, html) {
  var M = digestModel_(who);
  var esc = function (t) { t = String(t == null ? '' : t); return html ? t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : t; };
  var B = function (t) { return html ? '<b>' + esc(t) + '</b>' : t.toUpperCase(); };
  var I = function (t) { return html ? '<i>' + esc(t) + '</i>' : t; };
  var out = ['🏡 ' + B(M.title) + (who ? ' · ' + esc(who) : '')];
  if (M.hijri) out.push(esc(M.hijri));
  var sec = function (title, body) { if (body.length) { out.push('', title); body.forEach(function (l) { out.push(l); }); } };

  var al = M.act.slice(0, 10).map(function (x) { return '• ' + (html ? I(x.tag) : '[' + x.tag + ']') + ' ' + esc(x.title); });
  if (M.act.length > 10) al.push('• dan ' + (M.act.length - 10) + ' lagi');
  sec('⚡ ' + B('Perlu tindakan (' + M.act.length + ')'), al);
  var el = [];
  M.events.forEach(function (g) { el.push(html ? I(g.day) : g.day + ':'); g.items.forEach(function (x) { el.push('• ' + esc(x.t) + '  ' + esc(x.title) + (x.mine ? '' : ' (' + esc(x.who) + ')')); }); });
  sec('📅 ' + B('Acara'), el);
  if (M.solat) sec('🕌 ' + B('Waktu solat') + ' (' + esc(M.solat.zone) + ')',
    [esc(M.solat.times.map(function (x) { return x[0] + ' ' + x[1]; }).join(' · '))].concat(M.solat.ibadah.map(function (x) { return '🌙 ' + esc(x); })));
  if (M.shop) sec('🛒 ' + B('Perlu dibeli (' + M.shop.count + ')'), [esc(M.shop.items.join(', ')) + (M.shop.more ? ' dan ' + M.shop.more + ' lagi' : '')]);
  if (M.budget) {
    var b = M.budget, bl = ['Belanja sejak gaji: ' + dgRm_(b.expense) + (b.today ? ' (hari ini ' + dgRm_(b.today) + ')' : '')];
    if (b.hasAcc) bl.push('Baki akaun ' + esc(who || 'Suami') + ': ' + dgRm_(b.mine));
    if (b.hasAcc && b.boleh != null) bl.push('Boleh belanja: ' + dgRm_(b.boleh) + ' (≈ ' + dgRm_(b.sehari) + ' sehari)');
    bl.push(b.daysLeft + ' hari lagi hingga gaji (' + b.next + ')');
    sec('💰 ' + B('Bajet'), bl);
  }
  if (!M.hasContent) out.push('', 'Tiada apa-apa yang mendesak hari ini.');
  return { text: out.join('\n'), hasContent: M.hasContent };
}

// ---------- RINGKASAN SEBAGAI GAMBAR (Telegram) ----------
// Dilukis dalam Google Slides sementara milik anda (Drive), ditukar ke PNG, kemudian fail dibuang ke Sampah.
// Tiada data dihantar ke perkhidmatan luar selain Google dan Telegram.
var DGI_ = { W: 540, H_PAGE: 960, M: 20, PAD: 14, SZ: 16, FONT: 'Instrument Sans', INK: '#12201B', MUTED: '#63726C', CARD: '#F2F5F3', BG: '#FFFFFF',
             ACC: '#1E6B4E', LATE: '#B83A30', SOON: '#9A6414', OK: '#1E6B4E', LINE: 1.38 };
// Warna ikut tema app (Hari Ini): terang / gelap. Disimpan setiap pengguna dari tetapan Tema dalam app.
var DGI_TEMA_ = {
  light: { BG: '#FFFFFF', CARD: '#F2F5F3', INK: '#12201B', MUTED: '#63726C', ACC: '#1E6B4E', HDR: '#1E6B4E', HDR2: '#174F3B', LATE: '#B83A30', SOON: '#9A6414', OK: '#1E6B4E',
           BOX: '#FFFFFF', ON: '#1E6B4E', ONINK: '#FFFFFF', ONSUB: '#CFE5DA', HSUB: '#CFE5DA' },
  dark:  { BG: '#0E1512', CARD: '#16201C', INK: '#E7EEEB', MUTED: '#8FA19A', ACC: '#5BC497', HDR: '#163D2E', HDR2: '#112D22', LATE: '#F2867A', SOON: '#E3AA55', OK: '#5BC497',
           BOX: '#22302A', ON: '#5BC497', ONINK: '#0E1512', ONSUB: '#173A2B', HSUB: '#A9C4B8' }
};
function dgTema_(who) {
  var g = function (w) { return prop_('DG_TEMA_' + w) === 'dark' ? 'dark' : 'light'; };
  if (who === 'Suami' || who === 'Isteri') return g(who);
  return g('Suami') === 'dark' && g('Isteri') === 'dark' ? 'dark' : 'light';   // group: gelap jika kedua-dua guna gelap
}
function setTemaRingkasan(v) {
  return api_(function () {
    v = v === 'dark' ? 'dark' : 'light';
    var w = CURRENT_WHO_ === 'Isteri' ? 'Isteri' : 'Suami';
    if (prop_('DG_TEMA_' + w) !== v) PropertiesService.getScriptProperties().setProperty('DG_TEMA_' + w, v);
    return { success: true, tema: v };
  });
}

// Anggaran tinggi teks (pt) untuk lebar tertentu: Slides tidak memberi ukuran sebenar sebelum dilukis
function dgiTextH_(paras, size, width) {
  var cpl = Math.max(10, Math.floor(width / (size * 0.53)));
  var lines = paras.reduce(function (n, p) { return n + Math.max(1, Math.ceil(String(p).length / cpl)); }, 0);
  return lines * size * DGI_.LINE + 4;
}

function digestImage_(who) {
  // Satu jenis huruf dan satu saiz (SZ) untuk semua teks; tebal & warna sahaja membezakan tajuk.
  var M = digestModel_(who), G = Object.assign({}, DGI_, DGI_TEMA_[dgTema_(who)]), W = G.W, CW = W - 2 * G.M, IW = CW - 2 * G.PAD, SZ = G.SZ, LH = SZ * G.LINE;
  // ---- 1. Susun atur dalam halaman tetap 9:16 (H_PAGE). Senarai dipendekkan supaya sentiasa muat. ----
  var H = G.H_PAGE, headH, footH, avail, HH, tileY, tileH;
  var setSize = function (sz) {   // saiz huruf tunggal; semua ukuran ikut saiz ini
    SZ = sz; LH = SZ * G.LINE;
    // Kepala gaya "hero" app: jenama, tarikh, hijri, kemudian 3 jubin (solat, tindakan, wang/beli), tepi helaian melengkung
    tileY = G.PAD + 4 + SZ * 0.8 * 1.35 + SZ * 1.6 * 1.25 + 14; tileH = SZ * 0.72 * 1.3 + LH + 16;
    HH = tileY + tileH + 40;
    headH = HH - 6 - G.M; footH = LH + 20; avail = H - headH - G.M - footH;
  };
  var build = function (capAct, capEv, shopLines) {
    var blocks = [];
    var sec = function (icon, title, kind, body, bodyH) { blocks.push({ icon: icon, title: title, kind: kind, body: body, h: G.PAD + LH + 6 + bodyH + G.PAD }); };
    if (M.act.length) {
      var acts = M.act.slice(0, capAct), paras = acts.map(function (x) { return x.tag + '   ' + x.title; });
      if (M.act.length > capAct) paras.push('dan ' + (M.act.length - capAct) + ' lagi');
      sec('⚡', 'Perlu tindakan', 'act', { items: acts, more: M.act.length - acts.length }, dgiTextH_(paras, SZ, IW) + (paras.length - 1) * 4);
    }
    if (M.events.length) {
      var ep = [], left = capEv, hidden = 0;
      M.events.forEach(function (g) {
        if (left <= 0) { hidden += g.items.length; return; }
        ep.push(g.day);
        g.items.forEach(function (x) { if (left-- > 0) ep.push(x.t + '   ' + x.title + (x.mine ? '' : ' (' + x.who + ')')); else hidden++; });
      });
      if (hidden) ep.push('dan ' + hidden + ' acara lagi');
      sec('📅', 'Acara', 'ev', { paras: ep }, dgiTextH_(ep, SZ, IW) + (ep.length - 1) * 4);
    }
    if (M.solat) sec('🕌', 'Waktu solat · ' + M.solat.zone, 'solat', M.solat, 2 * LH + 14 + (M.solat.ibadah.length ? 8 + dgiTextH_(M.solat.ibadah, SZ, IW) : 0));
    if (M.shop) {
      // Muatkan nama barang dalam bilangan baris yang ditetapkan
      var cpl = Math.max(10, Math.floor(IW / (SZ * 0.53))), maxCh = cpl * shopLines - 14, names = [], used = 0;
      var all = M.shop.items, total = M.shop.count;
      for (var i = 0; i < all.length; i++) { var add = (names.length ? 2 : 0) + all[i].length; if (used + add > maxCh) break; names.push(all[i]); used += add; }
      var sp = [names.join(', ') + (total > names.length ? ' dan ' + (total - names.length) + ' lagi' : '')];
      sec('🛒', 'Perlu dibeli · ' + total, 'shop', { paras: sp }, dgiTextH_(sp, SZ, IW));
    }
    if (M.budget) {
      var bd = M.budget, bp = ['Belanja sejak gaji: ' + dgRm_(bd.expense) + (bd.today ? ' (hari ini ' + dgRm_(bd.today) + ')' : '')];
      if (bd.hasAcc) bp.push('Baki akaun ' + (who || 'Suami') + ': ' + dgRm_(bd.mine));
      if (bd.hasAcc && bd.boleh != null) bp.push('Boleh belanja: ' + dgRm_(bd.boleh) + ' (≈ ' + dgRm_(bd.sehari) + ' sehari)');
      bp.push(bd.daysLeft + ' hari lagi hingga gaji (' + bd.next + ')');
      sec('💰', 'Bajet', 'bajet', { paras: bp }, dgiTextH_(bp, SZ, IW) + (bp.length - 1) * 4);
    }
    if (!blocks.length) sec('✅', 'Tiada apa-apa yang mendesak hari ini', 'none', { paras: [] }, 0);
    blocks.total = blocks.reduce(function (t, b) { return t + b.h + 12; }, 0);
    return blocks;
  };
  // Kurangkan bilangan item sehingga semua bahagian muat dalam halaman
  var tries = [[6, 5, 2], [5, 4, 2], [4, 3, 2], [3, 3, 1], [3, 2, 1], [2, 2, 1], [1, 1, 1]], blocks = null;
  // Huruf terbesar (19 hingga 16pt; 19 ialah had supaya "Maghrib" muat dalam petak solat) yang memuatkan semua kandungan; jika hari padat, kekal 16pt dan pendekkan senarai
  var fitted = false;
  [19, 18, 17].forEach(function (sz) {
    if (fitted) return;
    setSize(sz); blocks = build(tries[0][0], tries[0][1], tries[0][2]);
    if (blocks.total <= avail) fitted = true;
  });
  if (!fitted) {
    setSize(G.SZ);
    for (var k = 0; k < tries.length; k++) { blocks = build(tries[k][0], tries[k][1], tries[k][2]); if (blocks.total <= avail) break; }
  }
  // Ruang berbaki diagihkan sebagai jarak antara kad (maksimum 28pt)
  var gap = 12 + Math.max(0, Math.min(16, (avail - blocks.total) / Math.max(1, blocks.length)));

  // ---- 2. Templat tetap: satu fail Slides 9:16 dicipta sekali, dikosongkan dan diisi semula setiap kali ----
  var cache = CacheService.getScriptCache();
  for (var wt = 0; wt < 20 && cache.get('dgi_busy'); wt++) Utilities.sleep(1500);   // elak dua penghantaran menulis serentak
  cache.put('dgi_busy', '1', 60);
  try {
    var pres = dgiTemplate_(), id = pres.presentationId;
    // Dilukis melalui Slides API (batchUpdate), yang menerima kebenaran Drive sedia ada.
    // (SlidesApp memerlukan kebenaran "presentations" tambahan, jadi tidak digunakan.)
    var pageId = pres.slides[0].objectId, reqs = [], seq = 0;
    (pres.slides[0].pageElements || []).forEach(function (e) { reqs.push({ deleteObject: { objectId: e.objectId } }); });
    var rgb = function (hex) { var n = parseInt(hex.replace('#', ''), 16); return { red: (n >> 16 & 255) / 255, green: (n >> 8 & 255) / 255, blue: (n & 255) / 255 }; };
    var PT = function (v) { return { magnitude: v, unit: 'PT' }; };
    reqs.push({ updatePageProperties: { objectId: pageId, pageProperties: { pageBackgroundFill: { solidFill: { color: { rgbColor: rgb(G.BG) } } } }, fields: 'pageBackgroundFill.solidFill.color' } });
    var shape = function (type, x, y, w, h) {
      var oid = 'dg' + (++seq) + '_' + Utilities.getUuid().replace(/-/g, '').substring(0, 8);
      reqs.push({ createShape: { objectId: oid, shapeType: type, elementProperties: { pageObjectId: pageId, size: { width: PT(w), height: PT(h) },
        transform: { scaleX: 1, scaleY: 1, translateX: x, translateY: y, unit: 'PT' } } } });
      return oid;
    };
    var rect = function (x, y, w, h, color, round, alpha, line, type) {
      var oid = shape(type || (round ? 'ROUND_RECTANGLE' : 'RECTANGLE'), x, y, w, h);
      var fill = { color: { rgbColor: rgb(color) } }; if (alpha != null) fill.alpha = alpha;
      var sp = { shapeBackgroundFill: { solidFill: fill } }, fields = 'shapeBackgroundFill.solidFill.color' + (alpha != null ? ',shapeBackgroundFill.solidFill.alpha' : '');
      if (line) { sp.outline = { outlineFill: { solidFill: { color: { rgbColor: rgb(line.color) }, alpha: line.alpha } }, weight: PT(line.w || 1) }; fields += ',outline.outlineFill.solidFill.color,outline.outlineFill.solidFill.alpha,outline.weight'; }
      else { sp.outline = { propertyState: 'NOT_RENDERED' }; fields += ',outline.propertyState'; }
      reqs.push({ updateShapeProperties: { objectId: oid, shapeProperties: sp, fields: fields } });
      return oid;
    };
    var mix = function (a, b, t) {
      var A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), c = function (sh) { return Math.round(((A >> sh) & 255) * (1 - t) + ((B >> sh) & 255) * t); };
      return '#' + ((1 << 24) + (c(16) << 16) + (c(8) << 8) + c(0)).toString(16).slice(1);
    };
    // runs = [[teks, {color, bold}], ...]; '\n' memisahkan perenggan. Saiz sentiasa SZ.
    var rich = function (runs, x, y, w, h, align, size) {
      var str = runs.map(function (r) { return r[0]; }).join('');
      if (!str) return;
      var oid = shape('TEXT_BOX', x, y, w, Math.max(h, LH));
      reqs.push({ insertText: { objectId: oid, insertionIndex: 0, text: str } });
      reqs.push({ updateTextStyle: { objectId: oid, textRange: { type: 'ALL' }, fields: 'fontFamily,fontSize,foregroundColor,bold',
        style: { fontFamily: G.FONT, fontSize: PT(size || SZ), foregroundColor: { opaqueColor: { rgbColor: rgb(G.INK) } }, bold: false } } });
      var ps = { lineSpacing: 115, spaceAbove: PT(0), spaceBelow: PT(4) }, pf = 'lineSpacing,spaceAbove,spaceBelow';
      if (align) { ps.alignment = align; pf += ',alignment'; }
      reqs.push({ updateParagraphStyle: { objectId: oid, textRange: { type: 'ALL' }, style: ps, fields: pf } });
      var pos = 0;
      runs.forEach(function (r) {
        var len = r[0].length;
        if (len && r[1] && (r[1].color || r[1].bold)) {
          var st = {}, f = [];
          if (r[1].color) { st.foregroundColor = { opaqueColor: { rgbColor: rgb(r[1].color) } }; f.push('foregroundColor'); }
          if (r[1].bold) { st.bold = true; f.push('bold'); }
          reqs.push({ updateTextStyle: { objectId: oid, textRange: { type: 'FIXED_RANGE', startIndex: pos, endIndex: pos + len }, style: st, fields: f.join(',') } });
        }
        pos += len;
      });
      reqs.push({ updateShapeProperties: { objectId: oid, shapeProperties: { contentAlignment: 'TOP' }, fields: 'contentAlignment' } });
      return oid;
    };
    var text = function (str, x, y, w, h, color, bold, align) { return rich([[str, { color: color, bold: bold }]], x, y, w, h, align); };
    var CENTER = 'CENTER';

    // ---- 3. Kepala gaya hero app: gradien warna tab, corak songket, jubin, tepi helaian melengkung ----
    var NB = 14;
    for (var bi = 0; bi < NB; bi++) rect(0, bi * HH / NB, W, HH / NB + 1, mix(G.HDR, G.HDR2, bi / (NB - 1)), false);
    var cx = W - 50, cy = 20, sg = 30;
    for (var gy = -1; gy <= 6; gy++) for (var gx = -6; gx <= 3; gx++) {
      var dx = gx * sg + (gy % 2 ? sg / 2 : 0), dy = gy * sg * 0.86, dd = Math.sqrt(dx * dx + dy * dy), px = cx + dx, py = cy + dy;
      if (dd > 175 || px < -6 || px > W || py < -6 || py > HH - 44) continue;
      rect(px - 6, py - 6, 12, 12, '#FFFFFF', false, 0.16 * (1 - dd / 175), null, 'DIAMOND');
    }
    // Sama seperti hero Hari Ini: tarikh (kecil) di atas, ucapan besar "Selamat pagi, Suami"
    var jam = Number(fmt_(new Date(), 'H')), salam = jam < 12 ? 'Selamat pagi' : jam < 15 ? 'Selamat tengah hari' : jam < 19 ? 'Selamat petang' : 'Selamat malam';
    rich([[M.title + (M.hijri ? ' · ' + M.hijri : ''), { color: G.HSUB }]], G.M - 4, G.PAD, CW + 8, SZ * 0.8 * 1.35 + 6, null, Math.round(SZ * 0.8));
    rich([[salam + ', ', { color: '#FFFFFF', bold: true }], [who || 'Keluarga', { color: G.HSUB, bold: true }]], G.M - 4, G.PAD + 4 + SZ * 0.8 * 1.35, CW + 8, SZ * 1.6 * 1.25 + 8, null, Math.round(SZ * 1.6));
    // Jubin: Solat seterusnya · Tindakan · Boleh belanja (Suami) atau Perlu dibeli
    var nLate = M.act.filter(function (x) { return x.kind === 'late'; }).length, sn = M.solat && M.solat.next > -1 ? M.solat.times[M.solat.next] : null;
    var tiles = [['Solat seterusnya', sn ? sn[0] + ' ' + sn[1] : '–'], ['Tindakan' + (nLate ? ' · ' + nLate + ' lewat' : ''), String(M.act.length)],
                 M.budget && M.budget.hasAcc && M.budget.boleh != null ? ['Boleh belanja', dgRm_(M.budget.boleh).replace(/\.\d\d$/, '')] : ['Perlu dibeli', String(M.shop ? M.shop.count : 0) + ' barang']];
    var tw = (CW - 16) / 3, lsz = Math.round(SZ * 0.72);
    tiles.forEach(function (t, i) {
      var tx = G.M + i * (tw + 8);
      rect(tx, tileY, tw, tileH, '#FFFFFF', true, 0.10, { color: '#FFFFFF', alpha: 0.16, w: 1 });
      rich([[t[0], { color: G.HSUB, bold: true }]], tx + 6, tileY + 6, tw - 12, lsz * 1.3 + 4, null, lsz);
      rich([[t[1], { color: '#FFFFFF', bold: true }]], tx + 6, tileY + 6 + lsz * 1.3, tw - 12, LH + 4);
    });
    // Helaian kandungan dengan bucu atas melengkung (26pt seperti app)
    rect(0, HH - 26, W, 156, G.BG, true);
    rect(0, HH + 40, W, H - HH - 40, G.BG, false);

    // ---- 4. Kad ----
    var y = headH + G.M;
    var KC = { late: G.LATE, today: G.OK, soon: G.SOON };
    blocks.forEach(function (b) {
      rect(G.M, y, CW, b.h, G.CARD, true);
      var x = G.M + G.PAD, ty = y + G.PAD;
      text(b.icon + '  ' + b.title, x - 4, ty - 4, IW + 8, LH + 8, G.INK, true);
      var by = ty + LH + 6, bh = b.h - (by - y) - G.PAD + 8;
      if (b.kind === 'act') {
        var runs = [];
        b.body.items.forEach(function (it, i) {
          runs.push([it.tag + '   ', { color: KC[it.kind], bold: true }], [it.title + (i < b.body.items.length - 1 || b.body.more ? '\n' : ''), null]);
        });
        if (b.body.more) runs.push(['dan ' + b.body.more + ' lagi', { color: G.MUTED }]);
        rich(runs, x - 4, by - 4, IW + 8, bh);
      } else if (b.kind === 'ev') {
        var er = [];
        b.body.paras.forEach(function (p, i) {
          var nl = i < b.body.paras.length - 1 ? '\n' : '';
          if (p === 'Hari ini' || p === 'Esok') er.push([p + nl, { color: G.MUTED, bold: true }]);
          else if (p.indexOf('   ') < 0) er.push([p + nl, { color: G.MUTED }]);
          else { var k = p.indexOf('   '); er.push([p.substring(0, k + 3), { color: G.ACC, bold: true }], [p.substring(k + 3) + nl, null]); }
        });
        rich(er, x - 4, by - 4, IW + 8, bh);
      } else if (b.kind === 'solat') {
        var gw = (IW - 4 * 6) / 5, boxH = 2 * LH + 10;
        b.body.times.forEach(function (t, i) {
          var on = i === b.body.next, bx = x + i * (gw + 6);
          rect(bx, by, gw, boxH, on ? G.ON : G.BOX, true);
          rich([[t[0] + '\n', { color: on ? G.ONSUB : G.MUTED }], [String(t[1]), { color: on ? G.ONINK : G.INK, bold: true }]],
            bx, by + 1, gw, boxH, CENTER);
        });
        if (b.body.ibadah.length) text(b.body.ibadah.map(function (s) { return '🌙 ' + s; }).join('\n'), x - 4, by + boxH + 4, IW + 8, LH * b.body.ibadah.length + 8, G.INK, false);
      } else if (b.kind === 'bajet') {
        var br = [];
        b.body.paras.forEach(function (p, i) {
          var k = p.indexOf(':'), nl = i < b.body.paras.length - 1 ? '\n' : '';
          if (k > -1) br.push([p.substring(0, k + 1), { color: G.MUTED }], [p.substring(k + 1) + nl, { bold: true }]);
          else br.push([p + nl, { color: G.MUTED }]);
        });
        rich(br, x - 4, by - 4, IW + 8, bh);
      } else if (b.body.paras && b.body.paras.length) {
        text(b.body.paras.join('\n'), x - 4, by - 4, IW + 8, bh, G.INK, false);
      }
      y += b.h + gap;
    });
    text('🏡 Hub Rumah Tangga · balas /senarai atau /tugasan', G.M, H - footH, CW, LH + 8, G.MUTED, false, CENTER);
    Slides.Presentations.batchUpdate({ requests: reqs }, id);

    // ---- 5. Tukar ke PNG ----
    var th = Slides.Presentations.Pages.getThumbnail(id, pageId, { 'thumbnailProperties.mimeType': 'PNG', 'thumbnailProperties.thumbnailSize': 'LARGE' });
    return UrlFetchApp.fetch(th.contentUrl).getBlob().setName('ringkasan-' + todayKey_() + '.png');
  } finally {
    cache.remove('dgi_busy');
  }
}

// Templat "Hub Rumah - templat ringkasan" (9:16). Dicipta sekali daripada PowerPoint kosong supaya saiz
// potret diterima, ID disimpan dalam Script Property DGI_DECK_ID. Dicipta semula jika hilang atau saiz salah.
function dgiTemplate_() {
  var G = DGI_, props = PropertiesService.getScriptProperties(), id = props.getProperty('DGI_DECK_ID'), pres = null;
  if (id) {
    try {
      if (DriveApp.getFileById(id).isTrashed()) throw new Error('trashed');
      pres = Slides.Presentations.get(id);
      var ps = pres.pageSize, ph = ps.height.unit === 'EMU' ? ps.height.magnitude / 12700 : ps.height.magnitude;
      if (Math.abs(ph - G.H_PAGE) > 2) pres = null;
    } catch (e) { pres = null; }
  }
  if (!pres) {
    id = dgiCreateDeck_(G.W, G.H_PAGE);
    pres = Slides.Presentations.get(id);
    var ps2 = pres.pageSize, ph2 = ps2.height.unit === 'EMU' ? ps2.height.magnitude / 12700 : ps2.height.magnitude;
    if (Math.abs(ph2 - G.H_PAGE) > 2) throw new Error('Saiz templat tidak diterima (tinggi ' + Math.round(ph2) + 'pt)');
    props.setProperty('DGI_DECK_ID', id);
  }
  return pres;
}

// Templat PowerPoint kosong (1 slaid, 540pt lebar). Tinggi halaman ditukar setiap kali (sldSz cy, EMU).
var DGI_PPTX_B64_ = 'UEsDBBQAAAAIAA5SkF1ppByupwEAAIYMAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbM2XyU7DMBCG7zxFlEsOqHHZFzXlwHJik4AHMMm0tXBsyzMt9O2ZpIsqoE1ZKnxJZHvm/7+ZRNGkc/ZW6mgEHpU1WbKTtpMITG4LZfpZ8vR41TpOIiRpCqmtgSwZAyZn3a3O49gBRpxsMIsHRO5UCMwHUEpMrQPDJz3rS0m89H3hZP4i+yB22+1DkVtDYKhFlUbc7VxATw41RZdvvF2DxM/KxNH5JK6yymLpnFa5JD4WI1N8MGnZXk/lUNh8WHJK6jwg3+vwUvNSsZR/ACIuDGPxpakHjd9znZaVcmYdgwPlcJsDljhUJ8sNpnl3/Di8KiC6l55uZclRggu799ah4Ph0tUpzc6ACKqBoOZYETwrmzCu9c+vh++azHlXZazo6R6J6grXtr8v99C5MhdchmOVtAmKuXUplmmBQ8+a1HNsh4eJi56/JFrR/zNQOESrETu0GyLQXINN+gEwHATIdBsh0FCDTcYBMJ//NdCORZyRcXGzmmznRXotpSrMZjiYCks8aHmis4c+HkAXpRgoeqmFy/X0bapkmx5GC142MXnPhGYGofyO671BLAwQUAAAACAAOUpBdA7CS9uoAAABQAgAACwAAAF9yZWxzLy5yZWxzrZLBSgMxEIbvPkXIJadutioi0mwvIvQmUh9gSGZ3g7vJkBmlfXtDQbRSSw8eM/nnmy9hVuvdPKkPLBxzcmbZtEZh8jnENDjzun1a3BvFAinAlBM6s0c26+5q9YITSO3hMRKrCkns9ChCD9ayH3EGbjJhqjd9LjNIPZbBEvg3GNBet+2dLT8Zujtiqk1wumzCUqvtnvASdu776PEx+/cZk5wY8StRyVAGFKeJxFJBrsVDuqlkbU8L3Vwu9Pdj7YwCAQSszwUXVGp3kYj87RSyf65lPiTOCd3+5w/hTjAFDOeVgOjLyB4tQvcJUEsDBBQAAAAIAA5SkF2LFPzjeQEAANsCAAARAAAAZG9jUHJvcHMvY29yZS54bWyNks1OwzAQhO88RdRLTqnjFkqJkiAB4gQSUotA3Iy9TQ2Jbdnbpnl7nKRN+emBW1Yz+2k8m/R6V5XBFqyTWmUhHcdhAIprIVWRhc/L+2geBg6ZEqzUCrKwARde52cpNwnXFp6sNmBRggs8SLmEm2y0RjQJIY6voWJu7B3KiyttK4Z+tAUxjH+yAsgkjmekAmSCISMtMDIDcbRHCj4gzcaWHUBwAiVUoNAROqbk6EWwlTu50CnfnJXExsBJ60Ec3DsnB2Nd1+N62ll9fkpeHx8W3VMjqdqqOIzyVPAEJZZAuk+3ef8Ajv3ALTDU1g++xE9oam2F6yUBjltp0B8jL0CBZQgi2Dh/jcA0uNYqMgZ3KfnlbUklc/joD7eSIG6afIGwheCWKdWk5K/cbljYyvbuOe0cw5juW+yT+gD+9Unf1UF5md7eLe9H+SSm0yim0eRyGV8l9Dyhs7c23Y/9I7DaB/g/8SK5mH8jHgBdfu7hhbaN7478+R/zL1BLAwQUAAAACAAOUpBdntCOee8BAABtBAAAEAAAAGRvY1Byb3BzL2FwcC54bWydVMGO0zAQvSPxD5ZPcGiTQoVQ5WYFXa16oDRSs8t5sCeNhWNHtulu+XomCcmmUCFBTu/NPL0Zz9gRN0+1YSf0QTu75ot5yhla6ZS2xzW/L+5m7zkLEawC4yyu+RkDv8levhC5dw36qDEwsrBhzasYm1WSBFlhDWFOaUuZ0vkaIlF/TFxZaom3Tn6v0cbkTZq+S/ApolWoZs1oyHvH1Sn+r6lysu0vPBTnhvwyUbgIptA1ZguRPBPxxXkVslQkPRAfmsZoCZGmke209C64MrIdSG2jCxXL3SP63BETyVRL48BA5Tt213WX7e0sSI9o2aFyj+zVcvX2tUiuCEUOHo4emqprZcLEwWiFXfQXEp9d7AM9EFutFNpn3QUXu93G6KZLDFAcJBjc0HiyEkxAsh4DYovQrj4H7Ul5iqsTyug8C/oHLX/J2VcI2A51zU/gNdjIe1lPOmyaEH1W0MLIe+QdnMqmWC/bvfTgr8LeqzsdK3Q0GP6hRHq9RDIek/DlAPoS+5JWEq/MYzGdR9cDn3S57y4muz6Iod5vFXZg4YhtYkQbVzdgzxQa0Sdtv4X7pnC3EHHY4mVQHCrwqOhZjFseA2JLDXtD+o/UfXvoSz7SsKnAHlENFn8m2gfz0P89ssVyntLXPYwh1t734VlnPwFQSwMEFAAAAAgADlKQXUu12ocxAgAApAwAABQAAABwcHQvcHJlc2VudGF0aW9uLnhtbO2X326bMBTG7/cUlm+4mFL+hABFIZXWKdKkTIqa9AFcOElQjY1skyV9+tngBJJuUh8Armyf73zn+IdlwfzpVFF0BCFLzjLHf/AcBCznRcn2mfO6XU4SB0lFWEEoZ5A5Z5DO0+LbvE5rARKYIkpnIu3CZEoyfFCqTl1X5geoiHzgNTAd23FREaWnYu8WgvzR7hV1A8+L3IqUDNt88ZV8vtuVOfzkeVPp8p2JANr2IQ9lLS9u9Vfchru4bUmSI2yaNwlqyZmSGfYxIo3iz7wySXJd5qrRgwx7eKF5SFr8JlKB+FWspLpbQWWR4cAP4zCZRmGCkUjNio742F3M3f+k3447k1k0yI777KF284HyU4ajZJZ4nodRftbtB7FnHpNRp4wrkP+SPfpheFUVsCMNVVs4qY06U1jMiVlbr4UdvawFokSfFQxs8rppuxlK6JH6tdZURKwMKETonmWYYqQ1W/K2+chwOIsDU10o2kqArNgP8d4CN6+V2akOHXQpfXbWDcuViQ+6kNrJT4zPOwhmtut5bVxyWhbLktJ2Yk4CPFOBjkRXUyfftnyjaqsida719nPI8PeKTagySpICuQsA6QK5vAvkssfxYnC4Vx4WTdCjuUAY+QQ9n2nPpzuWI58OiuUT9nz8aexHI6ALFQtoNgCUBEkyArpQsYCiHlAQJJE3ArpQsYDiAaA4nI539JWKBZT0gAyd8ZK+UrGAHgeAolk8XtJXKu2X6+dPTPf232LxF1BLAwQUAAAACAAOUpBdUpxQyRwBAABxBAAAHwAAAHBwdC9fcmVscy9wcmVzZW50YXRpb24ueG1sLnJlbHOtlMFOwzAMhu88RZRLTjTtgIHQ0l0Q0g5IiI0HyFq3jUiTKA6DvT0RTFtbbRWHHv3b/v3JirNYfrea7MCjskawLEkZAVPYUplasPfN8/UDIxikKaW2BgTbA7JlfrV4Ay1D7MFGOSTRxKCgTQjukXMsGmglJtaBiZnK+laGGPqaO1l8yBr4LE3n3Hc9aN7zJKtSUL8qM0o2ewf/8bZVpQp4ssVnCyacGcFRqxJeJAbw0Vb6GoKgHbFXkSXRn/LzWLMpsZxXJg5cQwhx7XhCGySGhVmyVeYS4c20hICv3roe20EaW9PtlBA7BV8DiKM0BnE3JUSIvXAC+A3/xNH3Mp+UQW41rMNeQ2cVHXEM5H7yexpc0kE9boP3for8B1BLAwQUAAAACAAOUpBdXJxHFEQBAACJAgAAEQAAAHBwdC9wcmVzUHJvcHMueG1stZLLTsMwEEX3SPxD5L1rO0nzUpMqaYKExIIFfICVOK2l+CHbfSDEvxNCChQ23bCb0ejeOXc0q/VJDN6BGcuVzAFZYOAx2aqOy20Onp/uYAI866js6KAky8ELs2Bd3N6sdKYNs0w66kbpo/FGI2kzmoOdczpDyLY7JqhdKM3kOOuVEdSNrdmiztDjuEAMyMc4QoJyCWa9uUav+p63rFbtXowAnyaGDROJ3XFtz276GrefOS6QijEkO7kH6+bK2xueg9cmjjZNGpYwwsEGhiT0YZU2FYxqEsQYE1z68duHmoRZx21LTXcv6JY1HXc1dfQMR8I/eIK3RlnVu0WrxJwTaXVkRis+RSV4vteBDjnAABUrNMFdMtYBKXHklzBOkxKGgZ/CsqprWFVlsowiHy8J/mJkPd0PbmKsNf8vPPR9TfT7e4p3UEsDBBQAAAAIAA5SkF1nMyaNmwEAAIIDAAARAAAAcHB0L3ZpZXdQcm9wcy54bWyNU8FO4zAQva/EP1i+g5MIQomackFwQVqkhr0bZ5oaObblcUvL1+8kbmkLPXCbN+N5fm/Gnt5vesPWEFA7W/P8KuMMrHKttl3NX5vHywlnGKVtpXEWar4F5Peziz9TX601fLwERgQWK1nzZYy+EgLVEnqJV86DpdrChV5GgqETbZAfRNwbUWRZKXqpLd/1h9/0u8VCK3hwatWDjYkkgJGRxONSe9yz+d+w+QBINGP3qSQjMf4jdzVH0zbLVf9mpTZDhs/IuB1IRvgSBkw80QVon2ERGX7SGG/KIuPiuNY4P5burstyLImfPGh0Cweo5qZNiKGVvnFPQbc1pw0l+PftHVREum5UpXZn1zLMlTSwz+MAZlNZ4YYNKy6uOSOaPBtlUHp7Ji2++nzlgu60ZZuaX+Y3ecHZdogoSOfUQXG3IgPPGL9iRr00YtqGC5+ceUdqi7zczSYdScnJZH/vgUQczyBpOp2QdRGwgU08GtrROL8ZJ2fnjJ+mzxvPRtPZd8firISO1jT3UtFLZ4qab+kxEIHa7sPEkr7P7D9QSwMEFAAAAAgADlKQXZMKbXUWBgAA5x0AABQAAABwcHQvdGhlbWUvdGhlbWUxLnhtbO1ZS4/bRBy/I/EdRr63jpN4m101W22yCYV229VuWtTjxJ7Y0x17rJnJ7uaG2iMSEqIgLkjcOCCgUitxKZ9moQiK1K/A348442TSfUOlNofEM/7934955PqNw4ihfSIk5XHbcq7WLERij/s0DtrWvUH/SstCUuHYx4zHpG1NiLRurH/4wXW8pkISEQT0sVzDbStUKlmzbenBNJZXeUJieDfiIsIKhiKwfYEPgG/E7HqttmJHmMYWinEEbO+ORtQjaJCytNanzHsMvmIl0wmPiV0vk6hTZFh/z0l/5ER2mUD7mLUtkOPzgwE5VBZiWCp40bZq2cey16/bJRFTS2g1un72KegKAn+vntGJYFgSOv3m6rXNkn8957+I6/V63Z5T8ssA2PPAUmcB2+y3nM6UpwbKHxd5d2turVnFa/wbC/jVTqfjrlbwjRm+uYBv1VaaG/UKvjnDu4v6dza63ZUK3p3hVxbw/WurK80qPgOFjMZ7C+g0nmVkSsiIs5tGeAvgrWkCzFC2ll05fayW5VqEH3LRB0AWXKxojNQkISPsAa6LGR0KmgrAawRrb/IpTy5MpbKQ9ARNVNv6JMFQETPI6xc/vX7xDL1+8fTo0fOjR78ePX589OgXA+FNHAc64asfvvznu8/Q38++f/XkazNe6vg/fv7899++MgOVDnz5zdM/nz99+e0Xf/34xADfEHiowwc0IhLdIQdoh0dgm0EAGYrTUQxCTHWKjTiQOMYpjQHdU2EFfWeCGTbgOqTqwfsCuoAJ+NH4YUXh3VCMFTUAb4VRBbjFOetwYbTpVipL98I4DszCxVjH7WC8b5LdnYtvb5xAOlMTy25IKmpuMwg5DkhMFErf8T1CDGQPKK34dYt6gks+UugBRR1MjS4Z0KEyE92kEcRlgs3xrvhm6z7qcGZiv0n2q0ioCsxMLAmruPEjPFY4MmqMI6Yjb2MVmpTcnQiv4nCpINIBYRz1fCKlieaumFTUvQXdwxz2LTaJqkih6J4JeRtzriM3+V43xFFi1JnGoY79WO5BimK0zZVRCV6tkHQMccDx0nDfp0Sdrrbv0SA0J0j6ZixMJUF4tR4nbIRJXDT5SruOaPy+d5+4d28Iaiye+Y69DDffp7tc+PTtb9ObeBxvE6iM9136fZd+F7v0snq++N48a8e2vunO2ERLd+AjytiumjByW2aNXIJ5fh8ms0FGVG74kxAeC3EVXCBw9owEV59SFe6GOAExTiYhkAXrQKKESzhmWEt5Z2dVCjZnc+70gAlorLa4n0839INnySYbBVIX1EgZnFRY49r5hDk58ITSHNcszX2jNFvzJtQNwum1grNSz0VDomBG/NTvOYNpWC4xRE5Ni1GIfWKY1uxzGpfiTfdUSlyMk2sLTrYXq4nF1RE6gDsCt+5ayMNJ2xrBtgkeowT4ybTTYBbAvZGncgOPr8U5i1fNWeXU3GUGV0QkQqpNLMOcKns1vVaJZ/rX3Wbqh4sxwD6rFo2W8z9qYc+HloxGxFNLZmbD4h0fKyJ2Q/8ADdlY7GDQu5lnl08ldPr6dADXZW6zSLxq4Ra1MX99U9QMZkmIi2xvabHP4dlzqUM20tSzl+h+RlMaF2iK++6akmYu7E8bfnZ6glVcYJTmaNviQoUculASUq8vYN3PZIFecOWqUpUQSy+jU13J/qxv5TzyJheEaocGSFDodCoUhGyrws5jmDl1fXmcMir6TKmuTPLfIdknbJBW70pqv4XCaTcpHJHh5oNmm6prGPTf4o1L80wLz0xQ8zSLX9M1LX6rq+dT4SQLsCaubra47ronXWoTOGWg9AsaNxUem21PB3wHoo/KdR5BIl5pFeVXTg5B55ZmXMrqv9oFtWqXv3fUnN1Y4uxa7XKc7Rp87b7Z1fZiidraOSQbLfwpxYcPQfYmHG/GLJ+RCYzyh22RGTzk/qR4ZDJvCbkjpi2dxTtkhKh/OA3rnEeLf33KxXwnF5DaXhI2jics8LNFpCSuH09cUkzPeCVxdoozMWAzyTk+j3LZIktPsfg8Lquf1WW187jMuRSXqcM3u6zwlG1KPPirU+Du9G8syF97lrLr/wJQSwMEFAAAAAgADlKQXdj9jY+lAAAAtgAAABMAAABwcHQvdGFibGVTdHlsZXMueG1sDcxJDoIwGEDhvYl3aP59LUNRJBTCICt36gEqlCHpQGijEuPdZfnyki/NP0qil1jsZDQD/+ABEro13aQHBo97g2NA1nHdcWm0YLAKC3m236U8cU95c6sUV+vQpmibcAajc3NCiG1Hobg9mFno7fVmUdxtuQykW/h705UkgecdieKTBtSJnsE3qoIgorTAp8vliGlIA1x6NMZxVNbVuan9Kix+QLI/UEsDBBQAAAAIAA5SkF2mLaI13QYAANIuAAAhAAAAcHB0L3NsaWRlTWFzdGVycy9zbGlkZU1hc3RlcjEueG1s7Vrvbts2EP++pxC0D/kwuJIo6p9Rp7CduguQtkGTPgAt0bEWWtIoOk06FOg77A32Ftu+7VH6JDtSoiU7Tpyg7lp3BgKLPp6Od/e7O5LnPH12PWPGFeVlmme9A+eJfWDQLM6TNLvoHbw9H3XCA6MUJEsIyzPaO7ih5cGzwx+eFt2SJS9JKSg3QERWdknPnApRdC2rjKd0RsoneUEzmJvkfEYEfOUXVsLJOxA9Yxaybd+akTQz6/f5Q97PJ5M0pkd5PJ/RTFRCOGVEgPrlNC1KLa14iLSC0xLEqLeXVDoE++Izlsjn+KL6fEMnRppc90zHth3gIF0lmQ4ZN64I65njC8e0Dp9aNXM9ki+XxTmnVI6yqxe8OCtOuVrh1dUpB5kg0jQyMqM9UwpQEzWbVb2kBtbK6xd6SLrXEz6TT3CPARrapnEjPy1Jo9fCiCti3FDj6es1vPH0+RpuSy9gtRaVVlXK3TYHaXPOU8GoccpITKc5SyBWnIWFWveyOMnjy9LIcrBNuqIydcFR2S+fxdQQNwWIFVKsqV0iJ622IuV6r2AvAISVuSjAvhsu+ydEKPLt2m7Hwa5tL1tPugUvxQuazww56JmcxkIFArk6KUXFqlmUSmWtkLge5MmN5BzDE5wECQfvT3P+3jTYcVb2zMjBGNYW6ovS1DR4e2a8NCPYMGcKJZLFIKdnxoIrXTKI7/5c5JO01qhaUk6xUpyJG0aV2YX8UGQOCjEC+W7SrPP2zDTKmRgySrJFWIjDIUvjS0PkBk1SYdR5r2CA6gAi5UJCLadE0iw5JZy8WZFcu0j5RvvE0oF0dzi5i3CSWLWjCW0jmqSDzDq1PyeoHIgeZNv3RBX2kBf57rcfVY8OpEIifcUWEfOZgSW9p+KqXAosS6+2tKTzyCXPaJxnicHoFWUPEI8eKf58mvKHS3cfKX2Uz7mYPlg8fqz4dLJW+rZTGuuUPiJieYNwt5HSiQDr3kMuEDapUxt9Tmr7rgd/K6mNHNddpLbrew7ydmy/sNrJrMZXzJGxQ9gFRAVTyiZ0IkGX7nSkPxQkOUuTUcrYmmOQuK5ORyLNREUJvGYrXTBX3xo5ll5JDWtFqnFLQRXdE5aoIPrNGwz7R3bodZ6Hfb8ThtjrDI7w885wgIfDvu1FoyH+YOqYgEgT6YyO0os5p6/nFRQPSQrHQoHluE1CTOTJcNsp4emUGOW5LILtpMDbSIoJIK5g/HVOOKxQJ4b76MRwHYTvz4ww8r7rzNCHrW8vN7Ybk76OyTPQhRqv5rPxSmR624hMuEqC6HXBiR8dnL7nuf/vss2/9bI9dEYj/6gfdWw7hAbDAIedCEEBH/genJZDHISD0aJslzLyMoiOh1brTx///PHTx7+2UK2t9s0dwgfQr0fGnKdgyGAQ+WgYDjoDB486+CgKOv2R73VGnovxcBD2h+7zD7KZ4OBuzKnqMxwnukPh4Fs9ilka87zMJ+JJnM/qZodV5O8oL/JU9Tscu26aKIgQsqMoCDwnqvMEdNNPpa3V9DFixl+SwoAuBezsAjoOgDjsipcwGl8gSUOShiQNRiSOoTUCHPVAU5CmLHhcTXE1BWsK1hRPUzxN8TUFasyUpdklOEM+TGOSs58rgh5VNQaqxAm5yefiOKmRaFGqvoODAxy6Po4gd7qSwo8T59bbS7ye3eJFG3idFq+7gRe1ePEGXrfF623gxS1efwOv1+INNvD6Ld5wA2/Q4o028IZtLOwNzEvA6a3jNvDiWpWWUo1lF+KefdqA+nROxmfvmxM91FVVVCk5yQb8UvXfZA8xq7/C1BRKBDQqT+dZLOR8tbPFA9nXU6PTuC6TixK5mB3PX0Gv1FqpwlDeQe4l5dkjKrK1Wm/BQqmoKo4T2IZ75k+zXzpM1HscWZmgpG7slSsTcVnLXlu9l71aqP3slotnhJ/ADopRJA1LMyjT4KqOJug7xJf2P0i012EwymEja4zu85Swyhnj+XBKuBHDR8/89PEPcxWq6gDxJaDK7oIquwuq7H6o1BA1cATgfa8NBwq9wNslOH6/BQcKdwAO1MDhNnDoPnILDxT6O54eCO8AHm6DB27hUfdodxiPNflh7wAeuMHDa/BAthfgXcbjn793Ew6vgcNvweE52P/uytUu4OE3eAQtPKLACfd4fAU8ggaPcPWwu8fjv8cjbPCIWniEoY/2eHwFPCJ9UWxdDYtuLqaULy6K8MZphVpt3e2+W8OyfKv8Igi2W6Lhzt7wtBP2/ll/5VKN9L1/7r4CuYHj7x10953ECVEY7h10zy1B7bF7B919bA+wu6/R952jQd19kb7vYAu/seyL9PJJs324tNq/AVmtf0Y//BdQSwMEFAAAAAgADlKQXRnL8fkNAQAAxgcAACwAAABwcHQvc2xpZGVNYXN0ZXJzL19yZWxzL3NsaWRlTWFzdGVyMS54bWwucmVsc8XVTWvDIBgH8Ps+hXjx1BjTNk1LTS9jUNhpdB9A4pMXlqioLcu3n2wwGiiyw8CL4Mvzf34nn+PpcxrRDawbtOKEZTlBoBotB9Vx8n55WVUEOS+UFKNWwMkMjpzqp+MbjMKHGtcPxqEQohzHvffmQKlrepiEy7QBFW5abSfhw9Z21IjmQ3RAizwvqb3PwPUiE50lx/YsGUaX2cBfsnXbDg086+Y6gfIPWlA3DhJexayvPsQK24HnOMvuzxePWBZaYPpYVqSUFTHZOqVsHZNtUso2Mdk2pWwbk5UpZWVMtksp28VkVUpZFZPtU8r2MRnLk361edSWdgxE5wD710HgQy0sVN8nP+uvgy7Gb/0FUEsDBBQAAAAIAA5SkF1LiVBXvQMAAK0MAAAiAAAAcHB0L3NsaWRlTGF5b3V0cy9zbGlkZUxheW91dDExLnhtbLVX0Y7aOBR936+wsg88ZZyEJARUpiJhslpp2hkV2nc3MUNUJ87ahkKrSv2t9nP6Jb12EgYYWjFa+kJCcn187jn34suLl5uSoTUVsuDVuOdeOT1Eq4znRfUw7r2dp3bUQ1KRKieMV3Tc21LZe3n914t6JFl+S7Z8pRBAVHJExtZSqXqEscyWtCTyite0gncLLkqi4Kt4wLkgHwG6ZNhznBCXpKisdr04Zz1fLIqMTnm2KmmlGhBBGVFAXy6LWnZo9TlotaASYMzqQ0pqW9OxBbqoeaEYnVT5fGMhEy/W8Ma1rkGCbMZyVJESHryD0CIjDJl4BIKhOd0oEybruaBU31Xrf0Q9q++FWf16fS9QkWu0FsXC7Ys2DDeLzA0+Wv7Q3ZLRZiFKfQV10GZsORba6k+snwEJlDUPs8en2fLuRGy2vDkRjbsN8N6mOquG3NN0POu0KO4uvY64rG959kGiikNiWocmz11Ek7y+1svWE6WhLMRFAc41FlmdOjoU73OSpwUKQ2/oO03q3sAP+9GhVp4TDMx7rUEQBW7gBcdKyHYLtYl5vtWr38MVFNCMxhYl71pmZMSkmqkto+ZLrT8MKQHBjECfWbSy384sJEuVMEqqnR/qOmFF9gEpjmheKPSKSEUFMhJAVwKkpqQMMQNJq/yeCPLmCLmhXhveHV/cOfhrH/tPfdQK3TOS0SVnOVDxLmGpFu7IUdh/87j4fGf9YOD9xtjQcYfRnzS21sqv2c7B/2m05m18lgdG4263gy3dZ245oxmHnylG15SdAe89E36+LMT56P1noqd8JdTybHj/ufDF4iT6pVvM71psShQ96Kz+JTorh06Sn+AoJGzR9ZTz+6bCp2r/F9W+gONPZ/E5iJPJ1IkC+yaahHYU+YEdT/0bO4n9JJk4wTBN/C/dqZpDqqooaVo8rAS9W+lD8jxXXOwNsNt/dAQIXN6ToPMk5Vx34b4r/iVcWSjR2PLfigjYoXPGvZwzl1Uk7BSZsSKn6PWqfH+kS3AJXWCiBOiT0nh/oGgTN03D6WRoO04Ec27sR/bQg/KNw8DzhpE/iOJ0V7RSZ14Bu3Nr9cfXb3//+Pr9ArWK9ydIOBFupWrv0EoUkEgcD0MviWI7dv3U9qfDgT1Jw8BOg77vJ3E0Sfo3X/Qk6vqjTFAz7v6bd4Oy6z8ZlcsiE1zyhbrKeNnO3LjmH6moeWHGbtdpB+U10T/eoet5Xn8w7GwCbt3VsMXNrGxKhIlXpL5bmyIpzTmXmEc1/C9oa+QxBO/9z7j+CVBLAwQUAAAACAAOUpBdgGXhiLcAAAA2AQAALQAAAHBwdC9zbGlkZUxheW91dHMvX3JlbHMvc2xpZGVMYXlvdXQxMS54bWwucmVsc43PvQ7CIBAH8N2nICxMQutgjCntYkwcXIw+wAWuLbEFwqHRt5fRJg6O9/X755ruNU/siYlc8FrUshIMvQnW+UGL2/W43glGGbyFKXjU4o0kunbVXHCCXG5odJFYQTxpPuYc90qRGXEGkiGiL5M+pBlyKdOgIpg7DKg2VbVV6dvg7cJkJ6t5Otmas+s74j926Htn8BDMY0aff0QompzFM1DGVFhIA2bNpfzuL5ZqWSK4ahu1eLf9AFBLAwQUAAAACAAOUpBdAP3sDScEAAAFEQAAIQAAAHBwdC9zbGlkZUxheW91dHMvc2xpZGVMYXlvdXQxLnhtbM1YXY7bNhB+7ykI5cFPWuqHkmgj3sCSV0WBze4i3hyAK9G2EEpUSdqxWwTItdrj5CShKMnybraFWziAXyyKmhl+M98MyfHbd7uSgS0VsuDVdOReOSNAq4znRbWajj4+pjYeAalIlRPGKzod7akcvbv+5W09kSy/JXu+UUCbqOSETK21UvUEQpmtaUnkFa9ppb8tuSiJ0q9iBXNBPmvTJYOe44SwJEVldfriFH2+XBYZnfNsU9JKtUYEZURp+HJd1LK3Vp9irRZUajNG+zkkta/p1FKFYtQCRkxs9YRrXWvPswXLQUVKPfHYSIAFK3JqPsn6UVDajKrtr6Je1A/CaNxtHwQo8sZCp2nB7kMnBlslM4Av1Ff9kEx2S1E2Tx0IsJtajgX2zS9s5uhOgaydzIbZbH3/imy2vnlFGvYLwKNFG69acD+641nPAuEevOrxyvqWZ58kqLj2p3G/de8g0frcPOt1F/VMCWPN6iPRfIfH68vXgxHiADutl57rO8gLnscliiIPOZ2/Loocp5U49lp2S6hdzPN9o/2kn4YVMmFSLdSeUfNSNz8GhtDBYEQXjEUr++PCArJUCaOkOkRbXSesyD4BxQHNCwXeE6moACa/dHlpkw0IZaAYk7TKH4ggH15YbsHWBmmPEPb8/DNLfs/SYvPUrumdgyi5eWqJ0ovsBpXTCXP9yA07xnyMQ12AzxkLNV34wFgUeKHj/C/GzHjLXC0LSiJuTdoXVa6r3wwJW1Um8yxjYHOnNztjIKfLD12AuK7ytGDMvDSbCk2YAFvC9Eaxc42iKirVzkSBc4B6EG7fBjtwsA8P+Dqo3gAVBVETmQvE6w14/QHv2EXoMvH6A1404D2k4eUBRgPg4Agw9jC+TMDBADgcAHseDp3LBBwOgKMjwBHyL7TmogEwHgA3aC+06PAAeHwEOAyiCy26cd2Pj06PMxz3sj99f/6Jj/oTf04UBQ+MZHTNWa5B+Oc4+XOlvf5DX7EJW/anv/Pvxz/8D7eqpb5fN178GcTJbO7gwL7Bs9DGGAV2PEc3dhKjJJk5wThN0Jf+tp5rV1VR0rRYbQS93yjrVLZc6EXQ9QdGNIDzcxL0nKScN+lwzAo6BytLXTiGlt83ROgVembc8zFz3oiEh3tp00CBu0359CIuwVnuqSzXpl8NjfcTkjZx0zScz8a2vrvq/jlG2B57On3jMPC8MUYRjtND0srG80qjOzVXv3396823r3+fIVfhcbuqb9y3UnUjsBGFdiSOx6GX4NiOXZTaaD6O7FkaBnYa+AglMZ4l/s2Xpu110SQT1LTRv+V9A+6iH1rwssgEl3yprjJedr08rPlnKmpemHbedboG3GzfvhtiJwoC7Hc0aWz906CFbTNuUoSJ96S+35okKc2Gm5ipWv/f0OXIIAKP/r+4/g5QSwMEFAAAAAgADlKQXYBl4Yi3AAAANgEAACwAAABwcHQvc2xpZGVMYXlvdXRzL19yZWxzL3NsaWRlTGF5b3V0MS54bWwucmVsc43PvQ7CIBAH8N2nICxMQutgjCntYkwcXIw+wAWuLbEFwqHRt5fRJg6O9/X755ruNU/siYlc8FrUshIMvQnW+UGL2/W43glGGbyFKXjU4o0kunbVXHCCXG5odJFYQTxpPuYc90qRGXEGkiGiL5M+pBlyKdOgIpg7DKg2VbVV6dvg7cJkJ6t5Otmas+s74j926Htn8BDMY0aff0QompzFM1DGVFhIA2bNpfzuL5ZqWSK4ahu1eLf9AFBLAwQUAAAACAAOUpBdAVfoi20DAACWCwAAIQAAAHBwdC9zbGlkZUxheW91dHMvc2xpZGVMYXlvdXQyLnhtbLVW0XKbOhB9v1+hoQ9+IgIMDvbU6Rgc7tyZtMnU6QcoIIJagXQl2bXb6Ux/q/2cfkklAY6dpjPOlL4gIVZnd88epH35altTsMFCEtbMR/6ZNwK4yVlBmvv56N1t5sYjIBVqCkRZg+ejHZajVxf/vOQzSYsrtGNrBTREI2do7lRK8RmEMq9wjeQZ47jR30omaqT0q7iHhUAfNXRNYeB5E1gj0jjdfnHKflaWJMdLlq9r3KgWRGCKlA5fVoTLHo2fgsYFlhrG7j4OSe04njvs7r0DrJHY6FffudB55ytagAbVeuGWKIqBJgekrFEayRpIfiswNrNm86/gK34j7L43mxsBSGFwuv0O7D50ZrDdZCfw0fb7fopm21LUZtRkgO3c8RywM09o1vBWgbxdzB9W8+r6Cdu8unzCGvYO4IFTk1Ub3K/pBM4RHf4+qz5eya9Y/kGChul8TPptenuLNmcz8qpjXhkop6fBfISHzmVPltomrNgZJ3d6tItoRqVaqR3F9oWbhw1D6Hgp0rp2cOO+WzlA1iqlGDV7QtRFSkn+ASgGcEEUeI2kwgLYYPRfoCENO8pyZCFxU9wggd4+Qm5Z5DboPkLYU/h7Isc9kZ2awA1FOa4YLXQQwZ/RSortg8kAjHKT8obuqftDho1sLcHyiGHYezty6T/T5QrnTP+jFG8wPQE+eCb8bUXE6ejjZ6JnbC1UdTJ8+Fx4Uj6JPrS2w17bS6TwkbDHQ5wXhdLZfdJnPqKl04ndG07tpT7yTRafoyRdLL04ci/jxcSN4zByk2V46aZJmKYLL5pmafilvz4KnaoiNc7I/Vrg67W5Hk6rig+Dc+iPHyqiAxi+JlFfk4wx8xceViUcoiqlEm1Z/l8joT30lRnwHBqWkUnPyIqSAoM36/ruES/RELzo1klDP0lN8BdEm/pZNlkupq7nxbqhS8LYnQZavskkCoJpHJ7HSbYXrTSZNzq6U7X64+u3Fz++fh9Aq/Cwd9I3wpVU3QysBdGJJMl0EqRx4iZ+mLnhcnruLrJJ5GbROAzTJF6k48svpgfzw1kusO3r/iv6jtAPf+kJa5ILJlmpznJWd80l5OwjFpwR21/6XtcRbpC5GiZ+OPbDIIq7MunY+tFGC9v+0EqEiteIX2+sSGp7z6V2iesGuNPIgwk8aKgvfgJQSwMEFAAAAAgADlKQXYBl4Yi3AAAANgEAACwAAABwcHQvc2xpZGVMYXlvdXRzL19yZWxzL3NsaWRlTGF5b3V0Mi54bWwucmVsc43PvQ7CIBAH8N2nICxMQutgjCntYkwcXIw+wAWuLbEFwqHRt5fRJg6O9/X755ruNU/siYlc8FrUshIMvQnW+UGL2/W43glGGbyFKXjU4o0kunbVXHCCXG5odJFYQTxpPuYc90qRGXEGkiGiL5M+pBlyKdOgIpg7DKg2VbVV6dvg7cJkJ6t5Otmas+s74j926Htn8BDMY0aff0QompzFM1DGVFhIA2bNpfzuL5ZqWSK4ahu1eLf9AFBLAwQUAAAACAAOUpBdi2DtWlwEAABYEQAAIQAAAHBwdC9zbGlkZUxheW91dHMvc2xpZGVMYXlvdXQzLnhtbM1Y227bNhi+31MQ2oWvFFISdQrqFJYcbwPSJKjTB2AkOhZKHUbSrr2hQF9re5w+yUhKshw3KbzOC3IjUtR/+P4D+fPXm7ebkoE15aKoq/HIOUMjQKuszovqYTz6cDezoxEQklQ5YXVFx6MtFaO3Fz+9ac4Fy6/Itl5JoERU4pyMraWUzTmEIlvSkoizuqGV+raoeUmkeuUPMOfkkxJdMugiFMCSFJXV8fNj+OvFosjotM5WJa1kK4RTRqSCL5ZFI3ppzTHSGk6FEmO4H0OS24aOLUGzXynJLWAI+VotOdaFsj2bsxxUpFQLc5ppdqAJKTdfRXPHKdWzav0Lb+bNLTdM1+tbDopcC+mYLdh96Mhgy2Qm8ID9oZ+S882Cl3pU3gCbsYUssNVPqNfoRoKsXcyG1Wx58wRttrx8ghr2CuCeUm1VC+5bc9zenLtCMgqcnVU9XtFc1dlHAapa2aPNb83bUbQ267FZdq6XWpTVu0F/hPvKxdOeCF3XczxjIsYoiNGBU8IwdDHqjHW8wEWhf2iy6FTITVLnW819r0ZlKqmyZa2yVLYymZBzuWXUzNfMaTQJe6jGFrP0Wk4X79WS+ENhQVrnvQl8RpQHCGOd2o6zne9JbPTDmMiVEEbUdrRoZX+YW0CUMmWUVLswyouUFdlHIGtA80KCd0RIyoFxodq8SqKWLo0OI5JW+S3h5P2B5BZRY7zQWw/7wD8ffm8Xfu3mW0YyuqyZ2gzAPUUmaO9bStFmIP+hhHBjFIRq/p2E8BFyovBfJ8T98wlREn5ldldR5eqk0VMjYHWtTlN4kCauThPjpZoV+axgzLzo84umjIM1YSr7No6hkUUl25XQR6jfuDvi9m2QA3tNj7POTN0BKfZDFx0J14leEK47wPUGuLGD8dFwgxeE6w1w8QDX8UKD4ji8+AXx4gGvv4c3cqPoVeL1B7zBgNd1owC9SrzBgDfcwxtiz32VeMMBbzTg1WDxq8QbDXjjPbyBH77O/RY/W/M1ekWwK+7/8Q6gC525AohHd4AfqfO4r/NTIumjOu+dos7n0jJxWBK26Os9+n7Bh0+V5Ue1GO78ulA3dm3Fn36STqYo8u3LaBLYUYR9O5niSztNcJpOkB/PUvy57wByZaosSjorHlac3qykdWw4HOiG0PEGrysAp797+X1MZnWt470fFXyKqCwkb8Py+4pwpaGPjHO6yJzWI0HvkbnafRRcr8r7A7/4p/CL6n6V6Cdd4/4PSZs6s1kwncQ2QpHqyRMc2bGr0jcJfNeNIxxGyWyXtEJbXil0x+bq1y9//fz1y98nyFW43/2qs+dKyG4GVrxQhiRJHLhplNiJg2c2nsahPZkFvj3zPYzTJJqk3uVn3UU7+Dzj1LTmv+V9U+/gb9r6ssh4LeqFPMvqsvs/AJv6E+VNXZhfBA7qmnpzXscBCnDkdX2fgdaPBixsu3uTIYy/I83N2uRIaQ7U1Cw16hdGlyIDCdz7JXLxD1BLAwQUAAAACAAOUpBdgGXhiLcAAAA2AQAALAAAAHBwdC9zbGlkZUxheW91dHMvX3JlbHMvc2xpZGVMYXlvdXQzLnhtbC5yZWxzjc+9DsIgEAfw3acgLExC62CMKe1iTBxcjD7ABa4tsQXCodG3l9EmDo739fvnmu41T+yJiVzwWtSyEgy9Cdb5QYvb9bjeCUYZvIUpeNTijSS6dtVccIJcbmh0kVhBPGk+5hz3SpEZcQaSIaIvkz6kGXIp06AimDsMqDZVtVXp2+DtwmQnq3k62Zqz6zviP3boe2fwEMxjRp9/RCianMUzUMZUWEgDZs2l/O4vlmpZIrhqG7V4t/0AUEsDBBQAAAAIAA5SkF1PyoIcBQQAAGgSAAAhAAAAcHB0L3NsaWRlTGF5b3V0cy9zbGlkZUxheW91dDQueG1s7Vjdcto4FL7fp9C4F1w5so1sDFPSwSbe2Zm0yRT6AIotgrey5ZUEge50pq+1+zh9kpWEjSGhBabsXW6wkD995//YPm/frQoKloSLnJXDjnvldAApU5bl5eOw82ma2GEHCInLDFNWkmFnTUTn3fVvb6uBoNktXrOFBIqiFAM8tOZSVgMIRTonBRZXrCKlujdjvMBS/eWPMOP4SVEXFHqOE8AC56VVn+ennGezWZ6SMUsXBSnlhoQTiqVSX8zzSjRs1SlsFSdC0ZjT+yrJdUWGlnxidw9/WsDg+FLtuNa1Mj2d0AyUuFAb0ycGYlZKRWNuiWrKCdGrcvk7rybVPTcnPizvOcgzzVCftGB9o4bBzSGzgM+OPzZLPFjNeKGvyhNgNbQcC6z1L9R7ZCVButlM2910fncAm85vDqBhIwDuCNVWbZR7aY7XmDPNJSXA3VrV6CuqW5Z+FqBkyh5t/sa8LWJjs75W88btmspq3KBvwl3honGWXEUsW2shD+pqNvGACjmRa0rMn0r/GDW40pdildQWKe1PEwuIQsaU4HLrEHkd0zz9DCQDJMsleI+FJBwYZVQJKErtHWl8ZChJmd1jjj8+Y954sTJKNxrCxoU/dmS3cWSdTeCe4pTMGc2UEt6vuVV8UdWA6cxSklYt+Ae+PZBlyO+p4jDp4waOo9d7CYecbhg4dSIh3/P7Qfd5OolaxE+jZtZL6tZqZGSm3av190KnydAdgFp6B7BoF+u12O4BrLOL7bZY9BLr7umAWqx/DOu32OAYNmixvWPYXosNj2HDFts/ht0A4H5gTDVVOt2XdFs2v1hdOoNMcYm96oKNtD2R7pkiJyRlZQYoWRJ6Ar13Jv10nvPT2btnsidsweX8ZHp0Ln0+O8h+6b6GftbXuhfta975fS1A4Wtje21sr43ttbGd29j8prGNsSR7XQ1d4iU4k9aL9zbnci/FM/UFo63424/i0dgJffsmHAV2GCLfjsboxo4jFMcjx+8nMfrafBBlylSZFyTJHxec3C30N89pUXGh14Nut42IUuDyMQmamCSM6SrcjYp/iajMJN+E5a8F5kpCExn3cpG5rEd6jUcmNM8I+LAoHp75JbiEX9QwQFEfdI33PyRt7CZJMB71bccJ1YgiQqHd91T6RoHvef0Q9cIo2Sat0JaXSrtTc/X7t3/efP/27wVyFe4OBNQT4VbIegUWPFeGRFE/8OIwsiMXJTYa93v2KAl8O/G7CMVROIq7N1/1YMFFg5QTM6n4I2tmHC56MeUo8pQzwWbyKmVFPS6BFXsivGK5mZi4Tj3jWGL9aOiFnodQH/XqMCndmqvRFm7GHSZFKH+Pq7ulSZLCPOdis1WpkU6dIy0E7oyIrv8DUEsDBBQAAAAIAA5SkF2AZeGItwAAADYBAAAsAAAAcHB0L3NsaWRlTGF5b3V0cy9fcmVscy9zbGlkZUxheW91dDQueG1sLnJlbHONz70OwiAQB/DdpyAsTELrYIwp7WJMHFyMPsAFri2xBcKh0beX0SYOjvf1++ea7jVP7ImJXPBa1LISDL0J1vlBi9v1uN4JRhm8hSl41OKNJLp21VxwglxuaHSRWEE8aT7mHPdKkRlxBpIhoi+TPqQZcinToCKYOwyoNlW1Venb4O3CZCereTrZmrPrO+I/duh7Z/AQzGNGn39EKJqcxTNQxlRYSANmzaX87i+WalkiuGobtXi3/QBQSwMEFAAAAAgADlKQXemkxI/cBAAANhwAACEAAABwcHQvc2xpZGVMYXlvdXRzL3NsaWRlTGF5b3V0NS54bWztWd2OozYUvu9TIHqRKxYMBky0mVUgk6rS7Mxok30ADzgTuoCp7WSSVivta7WPs09Sm0BIMkmaaVKpUnMTGHP8+fx+nOG8/7DIM21OGE9p0euAd1ZHI0VMk7R47nU+j4cG6mhc4CLBGS1Ir7MkvPPh5of3ZZdnyR1e0pnQJETBu7inT4Uou6bJ4ynJMX9HS1LIZxPKcizkn+zZTBh+kdB5ZtqW5Zk5Tgu93s9O2U8nkzQmAxrPclKIFQgjGRZSfT5NS96glaeglYxwCVPt3lZJLEvS08ULHS/GL/Th6Rddq4TZXC4D/UbaH4+yRCtwLhcimpeYpZwW1RNejhkh6q6Y/8TKUfnIqg3380empYkCqDfqZv2gFjNXm6obc2f7c3OLu4sJy9VVekNb9HRL15bq11RrZCG0eLUYt6vx9GGPbDy93SNtNgeYG4cqq1bKvTbHbswZpyIjGlhb1ejLyzsaf+FaQaU9yvyVeWuJlc3qWk4b1ysovXGDemhuHs4bZ4lFSJOlOuRJXqtF3M24GIllRqr7eQZqNRIy+bRy7cayuS1eqp9KmknrMizLQCeF8XmkazwXUUZwsXafuImyNP6iCaqRJBXaR8wFYVqluiwaiajQRXVGBUmK5BEz/GkHeaVRWZnY2GM2Dj/sdmftdhXzxwzHZEqzRGpgXyICyp+6PGjRih8IxJ6UhK4vq6nKNeA6LgDOdnZCC1oAoVXWeU7ge/Zu6vH6hN0Ia7iIp1SyxZN+KNhajtldldRpkcgCV7cVwOxekpjZ5oLGf5PpC5WmT42ZWykjb+0WsLHqJFTrNardojotagAgPBUVoNeoTosKW1Tg+MA7GdZ7DQtbWHcDFtkInQPrtrBeC2vbyLPOgfVaWH8D1oeOfQ6s38KiFlZhwnNgUQsbbMB6rn9WyIKDjKYOkQJr6jqT4VQZVwTHtxjun7AY1Ncv0UJIq7eIzDmPyJSfpjib1DRmn0NjNvAh8t0jNOYELpDFcSqP/f2bqmWnQ7y0j3MOsc0+JjnEIfty7RAxHJXdqfajsjslfFR2py6Pyu4U21HZ/0YF7R4J3njkiMS0SLSMzEl2Arz9RvjxNGWnoztvRB/SGRPTk+HhW+HTyV70S3dn7sHuDF6uO1MJ/OsMM5lSNcc5b+c4D7qW7R7t1YAvme/aq117tWuv9n/u1bxjvZp7fq+2TWXwLCo71K+1VHbt16792rVfu/ZrK27zG24bYEG2iM27RL+WCH3331Fgnft901y7dyK/RSsrfnfDqD+wkGvcor5nIARdIxzAWyMKYRT1LTcYRvBr8307kaaKNCfD9HnGyMNM6KdGBZi2bwKnjYhU4PIxQU1MhpSqKtyMin+JqEwE29dEA3C5yFzWI0HjkVGWJkS7n+VPO35Bl/CLnO1I6L2usf+FpI3AcOgN+oFhWUhOnEKIjMCW6Rt6rm0HCPooHK6TlivLC6ndqbn6/dsfP37/9ucFctXcnO3IN8IdF/WdNmOpNCQMA8+OUGiEAA4NOAh8oz/0XGPoOhBGIepHzu1XNSMCsBszUg2efk6akRWAr4ZWeRozyulEvItpXk+/zJK+EFbStBqAAaseWc2xZNcgsICLfMeroyRVa66VsuZqblVlSMY+4vJhXuVIXr3momqplAO6OkVaEXNj4HfzF1BLAwQUAAAACAAOUpBdgGXhiLcAAAA2AQAALAAAAHBwdC9zbGlkZUxheW91dHMvX3JlbHMvc2xpZGVMYXlvdXQ1LnhtbC5yZWxzjc+9DsIgEAfw3acgLExC62CMKe1iTBxcjD7ABa4tsQXCodG3l9EmDo739fvnmu41T+yJiVzwWtSyEgy9Cdb5QYvb9bjeCUYZvIUpeNTijSS6dtVccIJcbmh0kVhBPGk+5hz3SpEZcQaSIaIvkz6kGXIp06AimDsMqDZVtVXp2+DtwmQnq3k62Zqz6zviP3boe2fwEMxjRp9/RCianMUzUMZUWEgDZs2l/O4vlmpZIrhqG7V4t/0AUEsDBBQAAAAIAA5SkF0ttCb1EgMAALgIAAAhAAAAcHB0L3NsaWRlTGF5b3V0cy9zbGlkZUxheW91dDYueG1stVbdbtowFL7fU1jZBVepkxAgoMFEQjNNakc12gfwEgPRHNuzDYNNlfZa2+P0SXbsEMq6TuoFu4md4/Pzne8c5+TN213N0JYqXQk+7oQXQQdRXoiy4qtx5+4295MO0obwkjDB6bizp7rzdvLqjRxpVl6RvdgYBC64HpGxtzZGjjDWxZrWRF8ISTmcLYWqiYFXtcKlIl/Bdc1wFAR9XJOKewd79RJ7sVxWBZ2JYlNTbhonijJiAL5eV1K33uRLvElFNbhx1n9CMntJx56pDKNzzvYecqpqC8LQm0D2xYKViJMaBLdWCzk1e6LlraLU7vj2nZILeaOcwYftjUJVaR0cDD18ODio4cbIbfAT81W7JaPdUtV2BS7QbuwFHtrbJ7YyujOoaITFo7RYz5/RLdaXz2jjNgA+CWqzasD9nU7k/cFDeMyqxavllSg+a8QF5GPTb9I7ajQ521WuT4n3WhrsIT4NrluyzC4V5d4G+QSrE5IR02Zh9oy6F2kfDoYCvIxAW3uU+3cLD+naZIwSfiTETDJWFZ+REYiWlUHXRBuqkAMDlwBcWnaM48i5pLy8IYp8fOK5YVE60C1C3FL4byK7LZEzYii6YaSga8FKQBCdg9PSQMrf4FoQtvQgINQ9DM7H8RLug83iey/NprMg6fmXybTvJ0nc89NZfOlnaZxl06A3zLP4vr1hJaRqqprm1Wqj6HxjvJeWKsTRAIfdx4oAgPPXJG5rkgthe+G0Kt1zVGVpVFOWLxuiIEJbmfB8lTkvI72WkQWrSoo+bOpPT3iJz8ELTBdw/Sw10X9o2izM8/5sOvSDIIGZl8aJP4ygfdN+L4qGSTxI0vzYtNpmzgHdS3v14cfP1w8/fp2hV/HpfIGP/ZU2hx3aqAoSSdNhP8qS1E/DOPfj2XDgT/N+z8973TjO0mSadS/v7ZwK41GhqBt978t2aIbxX2OzrgoltFiai0LUh/mLpfhKlRSVG8FhcBiaW8LG3iAaBNFgcGxggNauDixuZqfrEKauiZxvXY/U7mObOZGEX4RDizyq4JNfjslvUEsDBBQAAAAIAA5SkF2AZeGItwAAADYBAAAsAAAAcHB0L3NsaWRlTGF5b3V0cy9fcmVscy9zbGlkZUxheW91dDYueG1sLnJlbHONz70OwiAQB/DdpyAsTELrYIwp7WJMHFyMPsAFri2xBcKh0beX0SYOjvf1++ea7jVP7ImJXPBa1LISDL0J1vlBi9v1uN4JRhm8hSl41OKNJLp21VxwglxuaHSRWEE8aT7mHPdKkRlxBpIhoi+TPqQZcinToCKYOwyoNlW1Venb4O3CZCereTrZmrPrO+I/duh7Z/AQzGNGn39EKJqcxTNQxlRYSANmzaX87i+WalkiuGobtXi3/QBQSwMEFAAAAAgADlKQXesXn3fmAgAAZwcAACEAAABwcHQvc2xpZGVMYXlvdXRzL3NsaWRlTGF5b3V0Ny54bWy1VdFumzAUfd9XIPaQJ2ogJIWoSRVImSZ1bbS0H+CCSVDB9mwnSzZV6m9tn9Mv2bWBNGs7qQ/ZC7Yv917fc87V9dn5tq6sDRGyZHTc807cnkVoxvKSLse925vUCXuWVJjmuGKUjHs7Invnkw9nfCSr/BLv2FpZkILKER7bK6X4CCGZrUiN5QnjhMK/gokaKziKJcoF/g6p6wr5rjtENS6p3caL98SzoigzMmPZuiZUNUkEqbCC8uWq5LLLxt+TjQsiIY2J/rskteNkbN9VmN7blnETGzB49gSQZ4sqtyiuwRAbD22U/EYQond080nwBZ8L43u1mQurzHVsG2Oj9kfrhpogs0EvwpfdFo+2haj1ChRY27Ht2tZOf5G2ka2yssaYPVuz1fUbvtnq4g1v1F2ADi7VqJriXsPxOzgzrIg1r3BGVqzKibC8PcCudMkvWXYvLcoAmmaiQbr3aODrla9a6nNlW/IHiIirwoYLoVzPtTuGtDM6rEt2PKptzPKdvvQOVmPEo0qqhdpVxBy4/hSgoEbxcxAn05kbDpyLcDp0wjAYOPEsuHCSOEiSqTuI0iR46PohB6iqrElaLteCXK+VrXMJYATaYDm2CXVuF1B3rZKKYLqnXE085J8ir69pVoZsKMAIR/M5FvjrixSNINyA7BChTo1/a9LvNEkZU6DEoSr+MVQplGhk+bbGAm7olPGOp8xxGQk6RhZVmRPral3fveClfwxeYBZC6jep8f9D0yZemg5n08hx3RAmdByETuRD+8bDge9HYXAaxum+aaVGTqG69/bq0+Ovj0+Pv4/Qq+hwLMKMupSq3VlrUQKQOI6GfhLGTuwFqRPMolNnmg4HTjroB0ESh9Okf/Ggx6sXjDJBzKD+nHcj3gteDfm6zASTrFAnGavb1wJx9p0IzkrzYHhuO+I3uNLyeH4URaEXtjJBbd1qqkXNuDctUokvmF9vTJPAZSByYkwcXrS2R55d0MELOfkDUEsDBBQAAAAIAA5SkF2AZeGItwAAADYBAAAsAAAAcHB0L3NsaWRlTGF5b3V0cy9fcmVscy9zbGlkZUxheW91dDcueG1sLnJlbHONz70OwiAQB/DdpyAsTELrYIwp7WJMHFyMPsAFri2xBcKh0beX0SYOjvf1++ea7jVP7ImJXPBa1LISDL0J1vlBi9v1uN4JRhm8hSl41OKNJLp21VxwglxuaHSRWEE8aT7mHPdKkRlxBpIhoi+TPqQZcinToCKYOwyoNlW1Venb4O3CZCereTrZmrPrO+I/duh7Z/AQzGNGn39EKJqcxTNQxlRYSANmzaX87i+WalkiuGobtXi3/QBQSwMEFAAAAAgADlKQXc3KitWtBAAAwhIAACEAAABwcHQvc2xpZGVMYXlvdXRzL3NsaWRlTGF5b3V0OC54bWzNWN1yozYYve9TMPTCVwQE4i+zzo7Bcacz2SSzzj6AAnJMFxCVZMfezs7sa7WPs09SSYDtEMcmiTvTGyPLR0ffn47w9+Hjqsi1JaYsI+VwAM6sgYbLhKRZ+TAcfLmbGMFAYxyVKcpJiYeDNWaDjxe/fKjOWZ5eoTVZcE1QlOwcDfU559W5abJkjgvEzkiFS/HbjNACcfGVPpgpRY+CushN27I8s0BZqTfraZ/1ZDbLEjwmyaLAJa9JKM4RF+azeVaxlq3qw1ZRzASNWv3UJL6u8FAn93/crXRNwehSTAD9QnieTPNUK1EhJmJScsGgPWZ8rsWokkwKw6o7irEclcvfaDWtbqlaer28pVqWSqqGQjebHxqYWS9SA7Oz/KEdovPVjBbyKSKirYa6pWtr+WnKObziWlJPJtvZZH6zB5vML/egzXYDc2dT6VVt3HN37Nadu4znWAMbr1p7WXVFkq9MK4nwR7pfu7dB1D7LZzVvws8lld6GQf5o7m7O9kcCur5IpHLR9h3L7cTEsazAAU7tKwCe3SB2PWbNDnwVkXQtV9+Lp/AUlcmciEK9rzlzxqd8nWM1XuagkpD8oRzquS7nUjz7LKbYN2GKJW26bx3f4OvxDk8lP5RfVCzNkTiHOi6NL1NdYwWPc4zKTe74RZxnyVeNEw2nGdc+IcYx1VTcxKkVjJKdqz0UJS7TW0TR5w5zbVGlfG99Nttsv5xzR++cgtscJXhO8lQYYb+vArJ0tYX0T77j+q5M6EvZdwEAvttUuhu4DhCl0DP7L6W8k2lHVl8nx2poP8fawS7W3mKdPVi4i3W2WLgHa+1i4RbrHsO6W6x3DOttsf4xrL/FBsewwRYbHsOGL54heRgFYHNY3nmmZAWpI8WenCmz3e3JluCVW05xQspUy/ES5z3o7VfS380z2p/deSX7hCyouP360sPX0mezveynVjO4ucFkqnelzDnFZSY1RFcFPEf5TK8Fzn7P7Qag4wLr0PUGvRBY3rsFTisQvVLvB1mZCp2XQ7VqcS3eCc3O+QTwgP41VK0XvfjsAxrZ8IUAwt581gEdbfiA4wOvL2F4QGtbvsAOgjfxdfS44bPtwLPexNfR7JbPh479Jr6Orjd8kgy+ia+j/S2f5/pvy8f/4354nRK5rRKNEcdPlAieQolS/kyHgHVYiMyjcmFu4joTf46kF3+5UTwaW4FrXAYjzwgC6BrRGF4acQTjeGS54SSG39u/WqlwlWcFnmQPC4pvFlzvmw5g2r4JnG3UhQGnvx28NicTQmS+d7PiniIrM07rtPy5QFTs0GYGnC4zp42I30Zkmmcp1q4XxX0nLt4p4iLaDIJ6b2js/6BoYzCZeONRaIh7VDQ/IhgYoS3KN/Jc2w4D6AfRZFO0THpeCuv61urPH3//+vPHPyeoVXO3xSC054rxZqQtaCYciaLQs+MgMiIAJwYch74xmniuMXEdCOMoGMXO5XfZqgDwPKFY9UB+T9vuCYDP+idFllDCyIyfJaRoGjFmRR4xrUimejHAaronSyTfgQNo+bbneq22CNvap7LWrDspqkRy+glVN0tVJIVS1FhNVaJZ1NTIFmLuNJ8u/gVQSwMEFAAAAAgADlKQXYBl4Yi3AAAANgEAACwAAABwcHQvc2xpZGVMYXlvdXRzL19yZWxzL3NsaWRlTGF5b3V0OC54bWwucmVsc43PvQ7CIBAH8N2nICxMQutgjCntYkwcXIw+wAWuLbEFwqHRt5fRJg6O9/X755ruNU/siYlc8FrUshIMvQnW+UGL2/W43glGGbyFKXjU4o0kunbVXHCCXG5odJFYQTxpPuYc90qRGXEGkiGiL5M+pBlyKdOgIpg7DKg2VbVV6dvg7cJkJ6t5Otmas+s74j926Htn8BDMY0aff0QompzFM1DGVFhIA2bNpfzuL5ZqWSK4ahu1eLf9AFBLAwQUAAAACAAOUpBdWtO0knAEAAAxEgAAIQAAAHBwdC9zbGlkZUxheW91dHMvc2xpZGVMYXlvdXQ5LnhtbL2Y3XKbOBTH7/cpGPbCV4QvASJTp2NwvLMzaZJp0gdQQI6Z8rWS7Njd6Uxfa/dx+iR7JMAQJ+l6XHZvjCyOftL50B/Qu/fbItc2lPGsKqcT+8yaaLRMqjQrH6eTT/cLA080LkiZkrwq6XSyo3zy/uKXd/U5z9MrsqvWQgNEyc/JVF8JUZ+bJk9WtCD8rKppCfeWFSuIgL/s0UwZeQJ0kZuOZflmQbJSb8ezY8ZXy2WW0HmVrAtaigbCaE4ELJ+vspp3tPoYWs0oB4wa/XxJYlfTqV5nyf1W15QZ20CHrV+A58ldnmolKaDjNkvEmlHtKRMrLSa1JCkbXt8zSmWr3PzG6rv6lqmh15tbpmWpRLUI3WxvtGZmM0g1zIPhj12TnG+XrJBXiIi2neqWru3kryn76FZoSdOZ9L3J6uYV22R1+Yq12U1gDiaVXjWLe+mO07lzn4mcavbeq269vL6qks9cKyvwR7rfuLe3aHyW13rVhl9IlN6FQd40h5Pz1yNhB6HjYKx8RBhSah1ExUPYR1brref7gYsPXebtFGIbVelODn6AK7hKymRVQaU+NMicizuxy6lqb3K7lib5YznVc132pXT5Ebr4FwiQJad86Dzf2zftAaeWP8oxBkNzAhtRp6Xx6U7XeCHinJJynzxxEedZ8lkTlUbTTGgfCBeUaSpwsG2BKOlCzaGQtExvCSMfD8jNimrle+ez2aX77aS7+sE2uM1JQldVnsIinDFKAHagDlNte+vTCsG3nSDwflAHyLZlsRxbCG9mvyDsSm2lrExBWmRTjVpfg3yaBzXhOvsZ99Wgmk6PQl4grY7iOXjIc3qe2/NCG6GjeWjIc3se6nm2G9j+0UBrCEQ90BsAMSTtNKDXA/0eCEXgW6cB/R4YDIABcp3TgEEPxD1Q0tBpQNwDwwHQ94ITkxK+qUnjagfaPzDkfhwKhzuGcMhtqiv3ViRfthri/JSGeC48KppnxRsigi345/y/GmKjcTXEdsbVENsaWUPCkSUkHFlBwpEFJBxZP8KR5SM8Tj0kHQz2ry4/+YYj9596weHP3nBOUSKvU6I5Ec9fYdAYSpSKFzpkWz8WIvNf5cLcx3UJ3yLSiz+9KJ7NLewZl3jmGxgjz4jm6NKIIxTHM8sLFzH62n3ZpOCqyAq6yB7hve1mLfRj02GbTmDabh91WMD4Twe/y8miqmS+h1nxxsjKUrAmLX+sCYMZuszY42Vm3IgEXUTu8iyl2vW6eDiIiz9GXOCrHtCvhsb5D4o2thcLfz4LDcvCcNYQIWyEDpRv5HuOE2IU4GixL1ouPS9hdcfW6vdvf/36/dvfI9SqOfyiB+254qJtaWuWgSNRFPpOjCMjstHCQPMwMGYL3zMWnotQHOFZ7F5+lScDNjpPGFVHDr+n3WGFjV4cVxRZwipeLcVZUhXtuYdZV0+U1VWmjj5sqz2s2BCQVRfj0HH90A3bNMHauqtardkcXKgSydkHUt9sVJEUSlFj1VXD2UxbI72JOTjrufgHUEsDBBQAAAAIAA5SkF2AZeGItwAAADYBAAAsAAAAcHB0L3NsaWRlTGF5b3V0cy9fcmVscy9zbGlkZUxheW91dDkueG1sLnJlbHONz70OwiAQB/DdpyAsTELrYIwp7WJMHFyMPsAFri2xBcKh0beX0SYOjvf1++ea7jVP7ImJXPBa1LISDL0J1vlBi9v1uN4JRhm8hSl41OKNJLp21VxwglxuaHSRWEE8aT7mHPdKkRlxBpIhoi+TPqQZcinToCKYOwyoNlW1Venb4O3CZCereTrZmrPrO+I/duh7Z/AQzGNGn39EKJqcxTNQxlRYSANmzaX87i+WalkiuGobtXi3/QBQSwMEFAAAAAgADlKQXTfGNfiKAwAAzQsAACIAAABwcHQvc2xpZGVMYXlvdXRzL3NsaWRlTGF5b3V0MTAueG1stVbBjts2EL33Kwj14JOWkix7ZSPewJJXRYFNdlE7vTMSvSZCiSxJO3aLAPmt9nPyJR1SktfebAAvql5Eihq+efNmKM6bt/uKox1Vmol6NgivggGidSFKVj/OBh9WuZ8MkDakLgkXNZ0NDlQP3t789EZONS/vyEFsDQKIWk/JzNsYI6cY62JDK6KvhKQ1fFsLVREDr+oRl4p8BuiK4ygIxrgirPba/eqS/WK9ZgVdiGJb0do0IIpyYoC+3jCpOzR5CZpUVAOM231OyRwknXmgi1ntPeTs1A5WQu8GQi+WvEQ1qWBhxQynCPRBv4MxKwhHK7o3zkzLlaLUzurdL0ou5YNyu9/vHhRipUVrUTzcfmjNcLPJTfCz7Y/dlEz3a1XZEVRB+5kXeOhgn9iuAQlUNIvF02qxuX/BttjcvmCNOwf4xKmNqiH3fTiRdyZKeIyq46vlnSg+aVQLiMeG34R3tGhitqPctCkwFsrrZLAf8alz3Yll9qkoD9bJRxjdIplybZbmwKl7kfbhaCjgywkUuEdr/8PSQ7oyGaekPgpibjLOik/ICERLZtA7og1VyJGB4wCQVh3jNHKQtC4fiCK/PUNuVJSOdMcQdxL+WMhhJ+RZTaEHTgq6EbwEKlEf4lqpPCQUg0PQVLsH/vdPm1+juP2LAAollrT3A/2lFWjHj0L/x3xYVVw69Fk+cOftzGX4SpdLWgg415zuKL8APnol/GrD1OXow1ei52KrzOZi+Pi18Gz9InrfJyHuTsKCGHp2AIZ9HIASCl7/CVcF4euu9IP+/jZruCZsFH+N0my+CJKRf5vMx36SxCM/XcS3fpbGWTYPRpM8i790t04JoRpW0Zw9bhW939rL5LKshDi6xuHwKSNAoP+cjLqc5ELYU3ialbiPrKyNatLyx5Yo8NBlJuwvM/0qMu4UWXJWUvR+W318psuoD12g4wLoF6WJ/oeizcI8Hy/mEz8IEugD0zjxJxGUbzoeRdEkia+TND8WrbaR18Du0lr99vXvn799/aeHWsWnnRbcCHfatDO0VQwCSdPJOMqS1E/DOPfjxeTan+fjkZ+PhnGcpck8G95+sR1bGE8LRV07+GvZNZJh/F0rWbFCCS3W5qoQVduTYik+UyUFc21pGLSN5I7Yq2ESBpPoejKO2zQBt250bHHTU7oS4eodkfc7VySVu+cytyShb25r5MkEn/ThN/8CUEsDBBQAAAAIAA5SkF2AZeGItwAAADYBAAAtAAAAcHB0L3NsaWRlTGF5b3V0cy9fcmVscy9zbGlkZUxheW91dDEwLnhtbC5yZWxzjc+9DsIgEAfw3acgLExC62CMKe1iTBxcjD7ABa4tsQXCodG3l9EmDo739fvnmu41T+yJiVzwWtSyEgy9Cdb5QYvb9bjeCUYZvIUpeNTijSS6dtVccIJcbmh0kVhBPGk+5hz3SpEZcQaSIaIvkz6kGXIp06AimDsMqDZVtVXp2+DtwmQnq3k62Zqz6zviP3boe2fwEMxjRp9/RCianMUzUMZUWEgDZs2l/O4vlmpZIrhqG7V4t/0AUEsDBBQAAAAIAA5SkF3o5EnROQMAALMkAAAoAAAAcHB0L3ByaW50ZXJTZXR0aW5ncy9wcmludGVyU2V0dGluZ3MxLmJpbu1ZT2/aMBRnvZVvsFuWOzG0rHRTSsWgaEi0jUqotFPlJi5zG+LIMe3YR9r3230vgYAJBEIPaxL10Co49svvj/1ivxyUSqUP8PfnY6mkn/8aO8oz4T5l7pla06qqQlyL2dQdnalDs1s5Vc+bZf1T57pt/jAuFM+hvlCM4bd+r62oFYRanucQhDpmRzH6vYGpQAyELq5URf0phPcVoZeXFw0HvTSLjYOOPjI48wgX0z4Eq8AAzRa2Co+ZRV+BA602tUSzfKg/kWkTQsyDeZy6QjPwiHQZH2O4vPzOOP3NXIGdG+LrKOgPw+bDN48X1HoiQrM4wYLxaMyh7gu4PZK6P7L7WV8dze/tCEkFGbc4x9NlUBz8DK6WoA5fSysYCaCdZuNIR+FFcrQ5Il9gQboOHskx4D4ZEd6s6ii6DAGihWwogr1o2w35mlMCgAXYWBwfNpCSFaytKpgVKwYWdkCm4tgQI7RYCLUMroNbyHLUKlg+2kAq29koAly4pZBALGtLwp/cm7PneBje+3fUfWB3kWabvDAuDaNjBH3bzCZXeEyWUi302ce1tLbt6ZtsnOzcThYSoj4RgvAVEPt7lWiW5JZkl+zhAqnJses74ettEGIJoeda/BSUJHjDgZINM0zKRjjn6idwkPC4uOJkQO6tCbZlP058Qeyg8YZYIo9evI5gLOoWlbffmu0Kjuvymyhq/tw4WWmWTMrsPIAJXfCJEGe4PhNCyyq1002eJjQ3GptnwJd6lmcASNGDvQrIk+tsvB+xPKToJf6hiwuZo1MxfE/SCToVKkuno/iepjXPs4ubqpPIZewomfCkltG7nZX11yop1ap2VE1bOxFTj2ypxcREM+Nmba9TJGJNgpoWaTLQaAcWRxoB1VH4TaRZPoAvNn/LBfhi02HWZAx19HlFCOq5HmPOTIVcV+bSEJMWazAUandBbQJ59sPqqn3DwmnwfwCJBLD4QKLNPJr34vVWShn9hLOOedpmDtSySNG8iPMKhgo+IShrHnQp90WQsgvlwBqrfCyIPi6gF3FSsoJHtXqjfnp8Um9k1pPwfIrdgpmyxip+0kpcLWnMk09Sb+fk/9/5yiLv3Pz+A1BLAwQUAAAACAAOUpBdpMQKkvQAAADIAQAAFQAAAHBwdC9zbGlkZXMvc2xpZGUxLnhtbI2RwU4DIRCG7z4F4cLJsvVgzKZsDxo9qU1aH4DA7C4JDGTAVd9euttYYzz0xMD//98wsNl+Bs8moOwiKrFeNYIBmmgdDkq8HR6v7wTLRaPVPiIo8QVZbLurTWqzt6yGMbda8bGU1EqZzQhB51VMgFXrIwVd6pYGaUl/VGjw8qZpbmXQDvkpny7JJ4IMWHSpF/0PQpdAYt87Aw/RvIfKWiAEfobm0aXMuzqZ2Xt7XHM6EMCxwumJ0j7taJZfph0xZxVfc4Y6gOJcnoSTTS6huZB/4sOPRZ5byHNX4+lZp9epmnVb5yhA9/NRqs+3pH5Z5PwR3TdQSwMEFAAAAAgADlKQXWa6bX23AAAANgEAACAAAABwcHQvc2xpZGVzL19yZWxzL3NsaWRlMS54bWwucmVsc43PvQrCMBAH8N2nCFkymVQHFWnqIoLgJPoAR3Jtg20SclHs25vRgoPjff3+XH14jwN7YSIXvBYrWQmG3gTrfKfF/XZa7gSjDN7CEDxqMSGJQ7OorzhALjfUu0isIJ4073OOe6XI9DgCyRDRl0kb0gi5lKlTEcwDOlTrqtqo9G3wZmays9U8ne2Ks9sU8R87tK0zeAzmOaLPPyIUDc7iBabwzIWF1GHWXMrv/mxpK0sEV02tZu82H1BLAQIUAxQAAAAIAA5SkF1ppByupwEAAIYMAAATAAAAAAAAAAAAAACAAQAAAABbQ29udGVudF9UeXBlc10ueG1sUEsBAhQDFAAAAAgADlKQXQOwkvbqAAAAUAIAAAsAAAAAAAAAAAAAAIAB2AEAAF9yZWxzLy5yZWxzUEsBAhQDFAAAAAgADlKQXYsU/ON5AQAA2wIAABEAAAAAAAAAAAAAAIAB6wIAAGRvY1Byb3BzL2NvcmUueG1sUEsBAhQDFAAAAAgADlKQXZ7QjnnvAQAAbQQAABAAAAAAAAAAAAAAAIABkwQAAGRvY1Byb3BzL2FwcC54bWxQSwECFAMUAAAACAAOUpBdS7XahzECAACkDAAAFAAAAAAAAAAAAAAAgAGwBgAAcHB0L3ByZXNlbnRhdGlvbi54bWxQSwECFAMUAAAACAAOUpBdUpxQyRwBAABxBAAAHwAAAAAAAAAAAAAAgAETCQAAcHB0L19yZWxzL3ByZXNlbnRhdGlvbi54bWwucmVsc1BLAQIUAxQAAAAIAA5SkF1cnEcURAEAAIkCAAARAAAAAAAAAAAAAACAAWwKAABwcHQvcHJlc1Byb3BzLnhtbFBLAQIUAxQAAAAIAA5SkF1nMyaNmwEAAIIDAAARAAAAAAAAAAAAAACAAd8LAABwcHQvdmlld1Byb3BzLnhtbFBLAQIUAxQAAAAIAA5SkF2TCm11FgYAAOcdAAAUAAAAAAAAAAAAAACAAakNAABwcHQvdGhlbWUvdGhlbWUxLnhtbFBLAQIUAxQAAAAIAA5SkF3Y/Y2PpQAAALYAAAATAAAAAAAAAAAAAACAAfETAABwcHQvdGFibGVTdHlsZXMueG1sUEsBAhQDFAAAAAgADlKQXaYtojXdBgAA0i4AACEAAAAAAAAAAAAAAIABxxQAAHBwdC9zbGlkZU1hc3RlcnMvc2xpZGVNYXN0ZXIxLnhtbFBLAQIUAxQAAAAIAA5SkF0Zy/H5DQEAAMYHAAAsAAAAAAAAAAAAAACAAeMbAABwcHQvc2xpZGVNYXN0ZXJzL19yZWxzL3NsaWRlTWFzdGVyMS54bWwucmVsc1BLAQIUAxQAAAAIAA5SkF1LiVBXvQMAAK0MAAAiAAAAAAAAAAAAAACAATodAABwcHQvc2xpZGVMYXlvdXRzL3NsaWRlTGF5b3V0MTEueG1sUEsBAhQDFAAAAAgADlKQXYBl4Yi3AAAANgEAAC0AAAAAAAAAAAAAAIABNyEAAHBwdC9zbGlkZUxheW91dHMvX3JlbHMvc2xpZGVMYXlvdXQxMS54bWwucmVsc1BLAQIUAxQAAAAIAA5SkF0A/ewNJwQAAAURAAAhAAAAAAAAAAAAAACAATkiAABwcHQvc2xpZGVMYXlvdXRzL3NsaWRlTGF5b3V0MS54bWxQSwECFAMUAAAACAAOUpBdgGXhiLcAAAA2AQAALAAAAAAAAAAAAAAAgAGfJgAAcHB0L3NsaWRlTGF5b3V0cy9fcmVscy9zbGlkZUxheW91dDEueG1sLnJlbHNQSwECFAMUAAAACAAOUpBdAVfoi20DAACWCwAAIQAAAAAAAAAAAAAAgAGgJwAAcHB0L3NsaWRlTGF5b3V0cy9zbGlkZUxheW91dDIueG1sUEsBAhQDFAAAAAgADlKQXYBl4Yi3AAAANgEAACwAAAAAAAAAAAAAAIABTCsAAHBwdC9zbGlkZUxheW91dHMvX3JlbHMvc2xpZGVMYXlvdXQyLnhtbC5yZWxzUEsBAhQDFAAAAAgADlKQXYtg7VpcBAAAWBEAACEAAAAAAAAAAAAAAIABTSwAAHBwdC9zbGlkZUxheW91dHMvc2xpZGVMYXlvdXQzLnhtbFBLAQIUAxQAAAAIAA5SkF2AZeGItwAAADYBAAAsAAAAAAAAAAAAAACAAegwAABwcHQvc2xpZGVMYXlvdXRzL19yZWxzL3NsaWRlTGF5b3V0My54bWwucmVsc1BLAQIUAxQAAAAIAA5SkF1PyoIcBQQAAGgSAAAhAAAAAAAAAAAAAACAAekxAABwcHQvc2xpZGVMYXlvdXRzL3NsaWRlTGF5b3V0NC54bWxQSwECFAMUAAAACAAOUpBdgGXhiLcAAAA2AQAALAAAAAAAAAAAAAAAgAEtNgAAcHB0L3NsaWRlTGF5b3V0cy9fcmVscy9zbGlkZUxheW91dDQueG1sLnJlbHNQSwECFAMUAAAACAAOUpBd6aTEj9wEAAA2HAAAIQAAAAAAAAAAAAAAgAEuNwAAcHB0L3NsaWRlTGF5b3V0cy9zbGlkZUxheW91dDUueG1sUEsBAhQDFAAAAAgADlKQXYBl4Yi3AAAANgEAACwAAAAAAAAAAAAAAIABSTwAAHBwdC9zbGlkZUxheW91dHMvX3JlbHMvc2xpZGVMYXlvdXQ1LnhtbC5yZWxzUEsBAhQDFAAAAAgADlKQXS20JvUSAwAAuAgAACEAAAAAAAAAAAAAAIABSj0AAHBwdC9zbGlkZUxheW91dHMvc2xpZGVMYXlvdXQ2LnhtbFBLAQIUAxQAAAAIAA5SkF2AZeGItwAAADYBAAAsAAAAAAAAAAAAAACAAZtAAABwcHQvc2xpZGVMYXlvdXRzL19yZWxzL3NsaWRlTGF5b3V0Ni54bWwucmVsc1BLAQIUAxQAAAAIAA5SkF3rF5935gIAAGcHAAAhAAAAAAAAAAAAAACAAZxBAABwcHQvc2xpZGVMYXlvdXRzL3NsaWRlTGF5b3V0Ny54bWxQSwECFAMUAAAACAAOUpBdgGXhiLcAAAA2AQAALAAAAAAAAAAAAAAAgAHBRAAAcHB0L3NsaWRlTGF5b3V0cy9fcmVscy9zbGlkZUxheW91dDcueG1sLnJlbHNQSwECFAMUAAAACAAOUpBdzcqK1a0EAADCEgAAIQAAAAAAAAAAAAAAgAHCRQAAcHB0L3NsaWRlTGF5b3V0cy9zbGlkZUxheW91dDgueG1sUEsBAhQDFAAAAAgADlKQXYBl4Yi3AAAANgEAACwAAAAAAAAAAAAAAIABrkoAAHBwdC9zbGlkZUxheW91dHMvX3JlbHMvc2xpZGVMYXlvdXQ4LnhtbC5yZWxzUEsBAhQDFAAAAAgADlKQXVrTtJJwBAAAMRIAACEAAAAAAAAAAAAAAIABr0sAAHBwdC9zbGlkZUxheW91dHMvc2xpZGVMYXlvdXQ5LnhtbFBLAQIUAxQAAAAIAA5SkF2AZeGItwAAADYBAAAsAAAAAAAAAAAAAACAAV5QAABwcHQvc2xpZGVMYXlvdXRzL19yZWxzL3NsaWRlTGF5b3V0OS54bWwucmVsc1BLAQIUAxQAAAAIAA5SkF03xjX4igMAAM0LAAAiAAAAAAAAAAAAAACAAV9RAABwcHQvc2xpZGVMYXlvdXRzL3NsaWRlTGF5b3V0MTAueG1sUEsBAhQDFAAAAAgADlKQXYBl4Yi3AAAANgEAAC0AAAAAAAAAAAAAAIABKVUAAHBwdC9zbGlkZUxheW91dHMvX3JlbHMvc2xpZGVMYXlvdXQxMC54bWwucmVsc1BLAQIUAxQAAAAIAA5SkF3o5EnROQMAALMkAAAoAAAAAAAAAAAAAACAAStWAABwcHQvcHJpbnRlclNldHRpbmdzL3ByaW50ZXJTZXR0aW5nczEuYmluUEsBAhQDFAAAAAgADlKQXaTECpL0AAAAyAEAABUAAAAAAAAAAAAAAIABqlkAAHBwdC9zbGlkZXMvc2xpZGUxLnhtbFBLAQIUAxQAAAAIAA5SkF1mum19twAAADYBAAAgAAAAAAAAAAAAAACAAdFaAABwcHQvc2xpZGVzL19yZWxzL3NsaWRlMS54bWwucmVsc1BLBQYAAAAAJQAlAF4LAADGWwAAAAA=';

function dgiCreateDeck_(wPt, hPt) {
  var files = Utilities.unzip(Utilities.newBlob(Utilities.base64Decode(DGI_PPTX_B64_), 'application/zip', 't.zip'));
  var out = files.map(function (f) {
    if (f.getName() !== 'ppt/presentation.xml') return f;
    var xml = f.getDataAsString('UTF-8').replace(/<p:sldSz cx="\d+" cy="\d+"/, '<p:sldSz cx="' + Math.round(wPt * 12700) + '" cy="' + Math.round(hPt * 12700) + '"');
    return Utilities.newBlob(xml, 'application/xml', f.getName());
  });
  var pptx = Utilities.zip(out, 'ringkasan.pptx').setContentType('application/vnd.openxmlformats-officedocument.presentationml.presentation');
  var file = Drive.Files.create({ name: 'Hub Rumah - templat ringkasan (jangan padam)', mimeType: 'application/vnd.google-apps.presentation' }, pptx);
  return file.id;
}

// Hantar ringkasan sebagai gambar; jika gagal, hantar versi teks supaya ringkasan tidak hilang
function tgSendDigest_(chatId, who, shared) {
  DG_SHARED_ = !!shared;
  try {
    var blob = digestImage_(who);
    var res = tgFetch_('/bot', '/sendPhoto', {
      method: 'post', muteHttpExceptions: true, payload: { chat_id: String(chatId), photo: blob }
    });
    var j = JSON.parse(res.getContentText());
    if (j.ok) return { ok: true, image: true };
    throw new Error(j.description || 'sendPhoto gagal');
  } catch (e) {
    var r = tgApi_('sendMessage', { chat_id: chatId, text: buildDigest_(who, true).text.substring(0, 4000), parse_mode: 'HTML', disable_web_page_preview: true });
    return { ok: !!r.ok, image: false, error: 'Gambar gagal (' + e.message + '); dihantar sebagai teks.' };
  } finally { DG_SHARED_ = false; }
}

// ---------- Tetapan hidup/mati ----------
// REMINDER_EMAIL_ON / REMINDER_TG_ON: '1' = hidup, '0' = mati (lalai: hidup). REMINDER_HOUR: waktu hantar (lalai 7).
function remSettings_() {
  var tgConfigured = !!(prop_('TELEGRAM_BOT_TOKEN') && (prop_('TG_CHAT_SUAMI') || prop_('TG_CHAT_ISTERI') || prop_('TG_GROUP') || prop_('TELEGRAM_CHAT_ID')));
  var hour = parseInt(prop_('REMINDER_HOUR'), 10);
  if (isNaN(hour) || hour < 0 || hour > 23) hour = 7;
  return {
    emailOn: prop_('REMINDER_EMAIL_ON') !== '0',
    tgOn: tgConfigured && prop_('REMINDER_TG_ON') !== '0',
    tgConfigured: tgConfigured,
    hour: hour,
    emailTo: prop_('REMINDER_EMAILS') || ownerEmail_()
  };
}

// E-mel pemilik skrip. Jika kebenaran userinfo.email belum diberi, pulangkan '' (app tidak gagal).
// Penyelesaian: jalankan setupDailyReminder sekali dari editor, ATAU tetapkan Script Property REMINDER_EMAILS.
function ownerEmail_() {
  try { return Session.getEffectiveUser().getEmail() || ''; } catch (e) { return ''; }
}

function triggerActive_() {
  try {
    return ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'sendDailyDigest'; });
  } catch (e) { return null; }
}

function applyReminderTrigger_(enable, hour) {
  try {
    ScriptApp.getProjectTriggers().forEach(function (t) {
      if (t.getHandlerFunction() === 'sendDailyDigest') ScriptApp.deleteTrigger(t);
    });
    if (enable) ScriptApp.newTrigger('sendDailyDigest').timeBased().atHour(hour).everyDays(1).create();
  } catch (e) {
    throw new Error('Tidak dapat mengubah pencetus: ' + e.message + '. Jalankan setupDailyReminder sekali dari editor untuk memberi kebenaran.');
  }
}

function getReminderSettings() {
  return api_(function () {
    var s = remSettings_();
    s.triggerActive = triggerActive_();
    return { success: true, settings: s };
  });
}

function saveReminderSettings(p) {
  return api_(function () {
    p = p || {};
    var hour = parseInt(p.hour, 10);
    if (isNaN(hour) || hour < 0 || hour > 23) throw new Error('Waktu tidak sah.');
    PropertiesService.getScriptProperties().setProperties({
      REMINDER_EMAIL_ON: p.emailOn ? '1' : '0',
      REMINDER_TG_ON: p.tgOn ? '1' : '0',
      REMINDER_HOUR: String(hour)
    }, false);
    var s = remSettings_();
    applyReminderTrigger_(s.emailOn || s.tgOn, hour);   // semua saluran mati = pencetus dipadam
    s.triggerActive = triggerActive_();
    return { success: true, settings: s };
  });
}

// ---------- Penghantaran ----------
// Pengendali pencetus harian. Pelawat app tidak boleh memanggilnya secara terus.
function sendDailyDigest(e) {
  if (!fromTriggerOrEditor_(e)) return { success: false, message: 'Tidak dibenarkan.' };
  return sendDailyDigest_();
}

function sendDailyDigest_() {
  var s = remSettings_(), channels = [], errors = [];
  // Elak spam: hanya satu penghantaran setiap 60 saat (pencetus harian tidak terjejas)
  var cache = CacheService.getScriptCache();
  if (cache.get('digest_lock')) return { success: true, sent: false, throttled: true, channels: channels, errors: ['Ringkasan baru sahaja dihantar. Cuba lagi selepas 1 minit.'] };
  if (!s.emailOn && !s.tgOn) return { success: true, sent: false, channels: channels, errors: errors };
  var dg = buildDigest_();
  if (!dg.hasContent) return { success: true, sent: false, empty: true, channels: channels, errors: errors };
  cache.put('digest_lock', '1', 60);

  if (s.emailOn && !s.emailTo) errors.push('E-mel: tiada penerima. Tetapkan REMINDER_EMAILS dalam Script Properties atau jalankan setupDailyReminder dari editor.');
  if (s.emailOn && s.emailTo) {
    try {
      MailApp.sendEmail(s.emailTo, 'Ringkasan Harian Hub Rumah - ' + todayKey_(), dg.text);
      channels.push('E-mel');
    } catch (e) { errors.push('E-mel: ' + e.message); }
  }
  if (s.tgOn) {
    // Ringkasan peribadi kepada setiap orang yang telah menyambung Telegram (Isteri tanpa bajet)
    // Group keluarga: satu ringkasan bersama tanpa bajet. TG_DIGEST_TO: group | peribadi | kedua
    var targets = [], gid = prop_('TG_GROUP'), dto = tgDigestTo_();
    if (gid && dto !== 'peribadi') targets.push(['Group', gid, true]);
    if (!gid || dto !== 'group') ['Suami', 'Isteri'].forEach(function (w) { var c = prop_('TG_CHAT_' + w.toUpperCase()); if (c) targets.push([w, c]); });
    if (!targets.length && prop_('TELEGRAM_CHAT_ID')) targets.push(['', prop_('TELEGRAM_CHAT_ID')]);
    var ok = [];
    targets.forEach(function (t) {
      try {
        var res = t[2] ? tgSendDigest_(t[1], '', true) : t[0] ? tgSendDigest_(t[1], t[0]) : tgApi_('sendMessage', { chat_id: t[1], text: buildDigest_('', true).text.substring(0, 4000), parse_mode: 'HTML' });
        if (res.ok) ok.push(t[0] || 'Telegram'); else errors.push('Telegram ' + t[0] + ': ' + (res.description || 'gagal'));
        if (res.error) errors.push('Telegram ' + t[0] + ': ' + res.error);
      } catch (e2) { errors.push('Telegram ' + t[0] + ': ' + e2.message); }
    });
    if (ok.length) channels.push('Telegram (' + ok.join(', ') + ')');
  }
  return { success: true, sent: channels.length > 0, channels: channels, errors: errors };
}

// Butang "Hantar ujian" dalam app (mengikut saluran yang dihidupkan)
function sendDigestNow() {
  return api_(function () {
    var r = sendDailyDigest_();
    return { success: true, sent: r.sent, empty: !!r.empty, channels: r.channels, errors: r.errors,
             anyOn: remSettings_().emailOn || remSettings_().tgOn };
  });
}

// Pilihan: jalankan dari editor untuk memberi kebenaran dan menghidupkan pencetus
function setupDailyReminder(hour) {
  if (!fromTriggerOrEditor_()) return { success: false, message: 'Hanya dari editor.' };
  if (typeof hour !== 'number') hour = null;   // dari editor, argumen pertama mungkin objek acara
  var h = hour == null ? remSettings_().hour : hour;
  PropertiesService.getScriptProperties().setProperty('REMINDER_HOUR', String(h));
  applyReminderTrigger_(true, h);
}

// ==========================================
// DOKUMEN PENTING: MUAT NAIK KE GOOGLE DRIVE
// ==========================================

function docsFolder_() {
  var id = prop_('DOCS_FOLDER_ID'), folder = null;
  if (id) { try { folder = DriveApp.getFolderById(id); if (folder.isTrashed()) folder = null; } catch (e) { folder = null; } }
  if (!folder) {
    folder = DriveApp.createFolder('Hub Rumah Tangga - Dokumen Penting');
    PropertiesService.getScriptProperties().setProperty('DOCS_FOLDER_ID', folder.getId());
  }
  var share = prop_('DOCS_SHARE_WITH');
  if (share) {
    var emails = share.split(',').map(function (x) { return x.trim(); }).filter(function (x) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x); });
    if (emails.length) { try { folder.addViewers(emails); } catch (e2) {} }
  }
  return folder;
}

// Fail kekal PERSENDIRIAN dalam Drive anda (tidak dikongsi secara umum).
function uploadDokumen(name, mime, b64) {
  return api_(function () {
    var s = String(b64 || '');
    if (!s) throw new Error('Tiada fail.');
    if (s.length > 14000000) throw new Error('Fail terlalu besar (maks 10MB). Muat naik terus ke Google Drive dan tampal pautannya.');
    var okMime = /^(image\/(png|jpe?g|gif|webp|heic|heif)|application\/pdf)$/i.test(String(mime || ''));
    if (!okMime) throw new Error('Hanya gambar (JPG/PNG/HEIC) atau PDF dibenarkan.');
    var clean = str_(name, 120).replace(/[\\\/:*?"<>|]/g, '_') || ('dokumen_' + todayKey_());
    var file = docsFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(s), mime, clean));
    return { success: true, url: file.getUrl(), name: file.getName() };
  });
}

// ==========================================
// WAKTU SOLAT (JAKIM e-Solat) & HARI IBADAH
// ==========================================

var SOLAT_ZONES_ = [
  ['JHR01', 'Johor', 'Pulau Aur, Pulau Pemanggil'], ['JHR02', 'Johor', 'Johor Bahru, Kota Tinggi, Mersing, Kulai'],
  ['JHR03', 'Johor', 'Kluang, Pontian'], ['JHR04', 'Johor', 'Batu Pahat, Muar, Segamat, Gemas, Tangkak'],
  ['KDH01', 'Kedah', 'Kota Setar, Kubang Pasu, Pokok Sena'], ['KDH02', 'Kedah', 'Kuala Muda, Yan, Pendang'],
  ['KDH03', 'Kedah', 'Padang Terap, Sik'], ['KDH04', 'Kedah', 'Baling'], ['KDH05', 'Kedah', 'Bandar Baharu, Kulim'],
  ['KDH06', 'Kedah', 'Langkawi'], ['KDH07', 'Kedah', 'Puncak Gunung Jerai'],
  ['KTN01', 'Kelantan', 'Kota Bharu, Bachok, Machang, Pasir Mas, Pasir Puteh, Tanah Merah, Tumpat, Kuala Krai'],
  ['KTN02', 'Kelantan', 'Gua Musang, Jeli, Lojing'],
  ['MLK01', 'Melaka', 'Seluruh Negeri Melaka'],
  ['NGS01', 'Negeri Sembilan', 'Tampin, Jempol'], ['NGS02', 'Negeri Sembilan', 'Jelebu, Kuala Pilah, Rembau'],
  ['NGS03', 'Negeri Sembilan', 'Port Dickson, Seremban'],
  ['PHG01', 'Pahang', 'Pulau Tioman'], ['PHG02', 'Pahang', 'Kuantan, Pekan, Muadzam Shah'],
  ['PHG03', 'Pahang', 'Jerantut, Temerloh, Maran, Bera, Chenor, Jengka'], ['PHG04', 'Pahang', 'Bentong, Lipis, Raub'],
  ['PHG05', 'Pahang', 'Genting Sempah, Janda Baik, Bukit Tinggi'], ['PHG06', 'Pahang', 'Cameron Highlands, Genting Highlands, Bukit Fraser'],
  ['PHG07', 'Pahang', 'Rompin'],
  ['PLS01', 'Perlis', 'Kangar, Padang Besar, Arau'],
  ['PNG01', 'Pulau Pinang', 'Seluruh Negeri Pulau Pinang'],
  ['PRK01', 'Perak', 'Tapah, Slim River, Tanjung Malim'], ['PRK02', 'Perak', 'Kuala Kangsar, Sg. Siput, Ipoh, Batu Gajah, Kampar'],
  ['PRK03', 'Perak', 'Lenggong, Pengkalan Hulu, Grik'], ['PRK04', 'Perak', 'Temengor, Belum'],
  ['PRK05', 'Perak', 'Teluk Intan, Bagan Datuk, Seri Iskandar, Lumut, Sitiawan, Pangkor'],
  ['PRK06', 'Perak', 'Selama, Taiping, Bagan Serai, Parit Buntar'], ['PRK07', 'Perak', 'Bukit Larut'],
  ['SBH01', 'Sabah', 'Sandakan (Timur)'], ['SBH02', 'Sabah', 'Beluran, Telupid, Sandakan (Barat)'],
  ['SBH03', 'Sabah', 'Lahad Datu, Kunak, Semporna, Tawau (Timur)'], ['SBH04', 'Sabah', 'Bandar Tawau, Kalabakan, Tawau (Barat)'],
  ['SBH05', 'Sabah', 'Kudat, Kota Marudu, Pitas, Pulau Banggi'], ['SBH06', 'Sabah', 'Gunung Kinabalu'],
  ['SBH07', 'Sabah', 'Kota Kinabalu, Ranau, Kota Belud, Tuaran, Penampang, Papar, Putatan'],
  ['SBH08', 'Sabah', 'Keningau, Tambunan, Nabawan, Pensiangan'], ['SBH09', 'Sabah', 'Beaufort, Kuala Penyu, Sipitang, Tenom'],
  ['SGR01', 'Selangor', 'Gombak, Petaling, Sepang, Hulu Langat, Hulu Selangor, Shah Alam'],
  ['SGR02', 'Selangor', 'Kuala Selangor, Sabak Bernam'], ['SGR03', 'Selangor', 'Klang, Kuala Langat'],
  ['SWK01', 'Sarawak', 'Limbang, Lawas, Sundar, Trusan'], ['SWK02', 'Sarawak', 'Miri, Niah, Bekenu, Sibuti, Marudi'],
  ['SWK03', 'Sarawak', 'Bintulu, Belaga, Tatau, Sebauh'], ['SWK04', 'Sarawak', 'Sibu, Mukah, Dalat, Kanowit, Kapit'],
  ['SWK05', 'Sarawak', 'Sarikei, Matu, Julau, Daro, Bintangor'], ['SWK06', 'Sarawak', 'Sri Aman, Betong, Saratok, Lubok Antu'],
  ['SWK07', 'Sarawak', 'Serian, Simunjan, Samarahan, Sebuyau'], ['SWK08', 'Sarawak', 'Kuching, Bau, Lundu, Sematan'],
  ['SWK09', 'Sarawak', 'Zon Khas (Kampung Patarikan)'],
  ['TRG01', 'Terengganu', 'Kuala Terengganu, Marang, Kuala Nerus'], ['TRG02', 'Terengganu', 'Besut, Setiu'],
  ['TRG03', 'Terengganu', 'Hulu Terengganu'], ['TRG04', 'Terengganu', 'Dungun, Kemaman'],
  ['WLY01', 'Wilayah Persekutuan', 'Kuala Lumpur, Putrajaya'], ['WLY02', 'Wilayah Persekutuan', 'Labuan']
];

var HIJRI_BULAN_ = ['Muharram', 'Safar', 'Rabiulawal', 'Rabiulakhir', 'Jamadilawal', 'Jamadilakhir',
  'Rejab', 'Syaaban', 'Ramadan', 'Syawal', 'Zulkaedah', 'Zulhijjah'];

function zoneInfo_(z) {
  for (var i = 0; i < SOLAT_ZONES_.length; i++) if (SOLAT_ZONES_[i][0] === z) return SOLAT_ZONES_[i];
  return null;
}

function hm_(v) {
  if (v == null || v === '') return '';
  if (typeof v === 'number') return fmt_(new Date(v * 1000), 'HH:mm');
  var m = String(v).match(/(\d{1,2}):(\d{2})/);
  return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : '';
}

// Hijri -> {y, m, d}. Terima "1448-05-25" atau "25 Jamadilawal 1448".
function parseHijri_(h) {
  var s = String(h || '').trim(), m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return { y: +m[1], m: +m[2], d: +m[3] };
  m = s.match(/^(\d{1,2})\s+([A-Za-z' ]+?)\s+(\d{4})$/);
  if (m) {
    var nm = m[2].toLowerCase().replace(/[^a-z]/g, '');
    for (var i = 0; i < HIJRI_BULAN_.length; i++) {
      var b = HIJRI_BULAN_[i].toLowerCase();
      if (nm === b || nm.indexOf(b.substring(0, 5)) === 0) return { y: +m[3], m: i + 1, d: +m[1] };
    }
  }
  return null;
}
function hijriText_(h) {
  var p = typeof h === 'object' ? h : parseHijri_(h);
  return p ? p.d + ' ' + HIJRI_BULAN_[p.m - 1] + ' ' + p.y + 'H' : '';
}

var MON_EN_ = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

// Sumber 1: JAKIM e-Solat (rasmi)
function solatFromEsolat_(zone, startKey, endKey) {
  // e-Solat tidak menerima julat merentas tahun: pecahkan ikut tahun
  if (startKey.substring(0, 4) !== endKey.substring(0, 4)) {
    var a1 = solatFromEsolatOne_(zone, startKey, startKey.substring(0, 4) + '-12-31');
    try { a1 = a1.concat(solatFromEsolatOne_(zone, endKey.substring(0, 4) + '-01-01', endKey)); } catch (eY) {}
    return a1;
  }
  return solatFromEsolatOne_(zone, startKey, endKey);
}

function solatFromEsolatOne_(zone, startKey, endKey) {
  var url = 'https://www.e-solat.gov.my/index.php?r=esolatApi/takwimsolat&period=duration&zone=' + encodeURIComponent(zone);
  var res = UrlFetchApp.fetch(url, { method: 'post', payload: { datestart: startKey, dateend: endKey }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('e-Solat HTTP ' + res.getResponseCode());
  var j = JSON.parse(res.getContentText());
  var arr = (j && (j.prayerTime || j.prayertime)) || [];
  return arr.map(function (p) {
    var ds = String(p.date || ''), dk = '';
    var a = ds.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/), b = ds.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (a && MON_EN_[a[2].toLowerCase()]) dk = a[3] + '-' + ('0' + MON_EN_[a[2].toLowerCase()]).slice(-2) + '-' + ('0' + a[1]).slice(-2);
    else if (b) dk = ds;
    return { date: dk, hijri: String(p.hijri || ''), imsak: hm_(p.imsak), fajr: hm_(p.fajr), syuruk: hm_(p.syuruk),
             dhuhr: hm_(p.dhuhr), asr: hm_(p.asr), maghrib: hm_(p.maghrib), isha: hm_(p.isha) };
  });
}

// Sumber 2 (sandaran): api.waktusolat.app (data JAKIM, cerminan komuniti)
function solatFromMirror_(zone, startKey, endKey) {
  var out = [], d = parseDateKey_(startKey), end = parseDateKey_(endKey), seen = {};
  for (var n = 0; n < 3; n++) {
    var y = d.getFullYear(), m = d.getMonth() + 1, k = y + '-' + m;
    if (!seen[k]) {
      seen[k] = true;
      var res = UrlFetchApp.fetch('https://api.waktusolat.app/v2/solat/' + encodeURIComponent(zone) + '?year=' + y + '&month=' + m, { muteHttpExceptions: true });
      // Bulan pertama wajib; bulan seterusnya (cth. Januari tahun depan) mungkin belum diterbitkan
      if (res.getResponseCode() !== 200) { if (n === 0) throw new Error('waktusolat.app HTTP ' + res.getResponseCode()); break; }
      var j = JSON.parse(res.getContentText());
      (j.prayers || []).forEach(function (p) {
        var dk = y + '-' + ('0' + m).slice(-2) + '-' + ('0' + p.day).slice(-2);
        var fajr = hm_(p.fajr);
        var imsak = p.imsak != null ? hm_(p.imsak) : (typeof p.fajr === 'number' ? hm_(p.fajr - 600) : '');
        out.push({ date: dk, hijri: String(p.hijri || ''), imsak: imsak, fajr: fajr, syuruk: hm_(p.syuruk),
                   dhuhr: hm_(p.dhuhr), asr: hm_(p.asr), maghrib: hm_(p.maghrib), isha: hm_(p.isha) });
      });
    }
    d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    if (d > end) break;
  }
  return out.filter(function (x) { return x.date >= startKey && x.date <= endKey; });
}

// 40 hari bermula hari ini, disimpan dalam cache 6 jam
function solatDays_(zone) {
  var today = todayKey_(), endKey = addDays_(today, 40);
  var cache = CacheService.getScriptCache(), ck = 'solat3_' + zone + '_' + today;
  var hit = cache.get(ck);
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  var days = [], errs = [];
  try { days = solatFromEsolat_(zone, today, endKey); } catch (e1) { errs.push(e1.message); }
  var valid = function (a) { return a.some(function (x) { return x.date === today && x.fajr && x.isha; }); };
  if (!valid(days)) {
    try { days = solatFromMirror_(zone, today, endKey); } catch (e2) { errs.push(e2.message); }
  }
  days = days.filter(function (x) { return x.date && x.fajr && x.date >= today; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  if (!valid(days)) throw new Error('Waktu solat tidak dapat dimuatkan' + (errs.length ? ' (' + errs.join('; ') + ')' : '') + '.');
  try { cache.put(ck, JSON.stringify(days), 21600); } catch (e3) {}
  return days;
}

// Hari ibadah daripada tarikh Hijri JAKIM
var HARI_IBADAH_ = [
  [1, 1, 'Awal Muharram (Maal Hijrah)', 'hari'], [1, 9, 'Puasa sunat Tasua', 'sunat'], [1, 10, 'Puasa sunat Asyura', 'sunat'],
  [3, 12, 'Maulidur Rasul', 'hari'], [7, 27, 'Israk dan Mikraj', 'hari'], [8, 15, 'Nisfu Syaaban', 'hari'],
  [9, 1, 'Awal Ramadan', 'hari'], [9, 17, 'Nuzul Al-Quran', 'hari'],
  [10, 1, 'Hari Raya Aidilfitri (haram berpuasa)', 'hari'], [10, 2, 'Boleh mula puasa sunat enam Syawal', 'sunat'],
  [12, 9, 'Hari Arafah: puasa sunat Arafah', 'sunat'], [12, 10, 'Hari Raya Aidiladha (haram berpuasa)', 'hari'],
  [12, 11, 'Hari Tasyrik (haram berpuasa hingga 13 Zulhijjah)', 'hari']
];

function puasaDilarang_(h) {
  return !h || h.m === 9 || (h.m === 10 && h.d === 1) || (h.m === 12 && h.d >= 10 && h.d <= 13);
}

function ibadahFrom_(days) {
  var out = [];
  days.forEach(function (dd, i) {
    var h = parseHijri_(dd.hijri);
    if (!h) return;
    HARI_IBADAH_.forEach(function (e) { if (e[0] === h.m && e[1] === h.d) out.push({ date: dd.date, days: i, title: e[2], kind: e[3] }); });
    // Ayyamul Bidh 13-15 haribulan (bukan Ramadan; 13 Zulhijjah ialah Hari Tasyrik, jadi Zulhijjah bermula 14hb)
    var bidhStart = h.m === 12 ? 14 : 13;
    if (h.m !== 9 && (h.d === bidhStart || (i === 0 && h.d > bidhStart && h.d <= 15))) {
      out.push({ date: dd.date, days: i, title: 'Puasa sunat Ayyamul Bidh (' + bidhStart + ' hingga 15 ' + HIJRI_BULAN_[h.m - 1] + ')', kind: 'sunat' });
    }
    if (i <= 1) {
      var wd = parseDateKey_(dd.date).getDay();
      if ((wd === 1 || wd === 4) && !puasaDilarang_(h)) out.push({ date: dd.date, days: i, title: 'Puasa sunat ' + (wd === 1 ? 'Isnin' : 'Khamis'), kind: 'sunat' });
    }
  });
  out.sort(function (a, b) { return a.days - b.days; });
  return out;
}

function solatPayload_(zone) {
  var zones = SOLAT_ZONES_.map(function (z) { return { code: z[0], state: z[1], name: z[2] }; });
  if (!zone) return { success: true, zone: '', zones: zones };
  var zi = zoneInfo_(zone), days = solatDays_(zone);
  return {
    success: true, zone: zone, zoneName: zi ? zi[2] + ', ' + zi[1] : zone, zones: zones,
    today: days[0], tomorrow: days[1] || null, hijri: hijriText_(days[0].hijri),
    ibadah: ibadahFrom_(days).filter(function (x) { return x.days <= 30; }).slice(0, 8)
  };
}

function getSolat() {
  return api_(function () {
    var zone = prop_('SOLAT_ZONE');
    try { return solatPayload_(zone); }
    catch (e) {
      return { success: true, zone: zone, zones: solatPayload_('').zones, error: e.message };
    }
  });
}

function setSolatZone(zone) {
  return api_(function () {
    zone = String(zone || '').toUpperCase();
    if (zone && !zoneInfo_(zone)) throw new Error('Zon tidak sah.');
    PropertiesService.getScriptProperties().setProperty('SOLAT_ZONE', zone);
    return solatPayload_(zone);
  });
}


// ==========================================
// IMPORT RESEPI DARI PAUTAN (TikTok / Facebook / Instagram / YouTube / laman web)
// ==========================================
// Laman web resepi: dibaca daripada data berstruktur schema.org/Recipe (paling tepat).
// TikTok / Facebook / Instagram / YouTube: kapsyen video dibaca, kemudian bahan & cara diasingkan
// secara automatik berdasarkan tajuk seperti "Bahan", "Cara", senarai bernombor dan sukatan.
// Jika kapsyen tidak dapat dibaca (akaun peribadi / disekat), pengguna boleh tampal teks kapsyen.

var UA_BROWSER_ = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

function htmlDecode_(s) {
  return String(s || '')
    .replace(/&#x([0-9a-f]+);/gi, function (m, h) { try { return String.fromCodePoint(parseInt(h, 16)); } catch (e) { return ' '; } })
    .replace(/&#(\d+);/g, function (m, d) { try { return String.fromCodePoint(+d); } catch (e) { return ' '; } })
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
}
function stripTags_(s) {
  return htmlDecode_(String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|div|h\d)>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+/g, ' ').replace(/\n\s+/g, '\n').trim();
}
function metaContent_(html, prop) {
  var re = new RegExp('<meta[^>]+(?:property|name)=["\']' + prop.replace(/[:.]/g, '\\$&') + '["\'][^>]*>', 'i');
  var m = html.match(re);
  if (!m) return '';
  var c = m[0].match(/content=["']([^"']*)["']/i) || m[0].match(/content="([^"]*)"/i);
  return c ? htmlDecode_(c[1]) : '';
}

function fetchText_(url, ua) {
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true,
    headers: { 'User-Agent': ua || UA_BROWSER_, 'Accept-Language': 'ms-MY,ms;q=0.9,en;q=0.8' } });
  var code = res.getResponseCode();
  if (code >= 400) throw new Error('HTTP ' + code);
  return res.getContentText();
}

// Ikut pautan pendek (vt.tiktok.com, fb.watch, youtu.be) ke URL penuh
function resolveUrl_(url) {
  for (var i = 0; i < 4; i++) {
    var res = UrlFetchApp.fetch(url, { followRedirects: false, muteHttpExceptions: true, headers: { 'User-Agent': UA_BROWSER_ } });
    var code = res.getResponseCode();
    if (code < 300 || code >= 400) break;
    var h = res.getAllHeaders(), loc = h.Location || h.location;
    if (!loc) break;
    if (Array.isArray(loc)) loc = loc[0];
    url = /^https?:/i.test(loc) ? loc : url.replace(/^(https?:\/\/[^\/]+).*$/, '$1') + loc;
  }
  return url;
}

// ---------- Pengasing teks resepi ----------
var RX_ING_HEAD_ = /^[\W\d_]*(bahan[- ]?bahan|bahan|ingredients?|ramuan|perencah|bahan kisar|bahan tumis|bahan perapan|sos|kuah)\b[^\n]{0,30}$/i;
var RX_STEP_HEAD_ = /^[\W\d_]*(cara[- ]?cara|cara (memasak|masak|membuat|buat|penyediaan)|cara|langkah|method|steps?|directions|instructions|how to)\b[^\n]{0,30}$/i;
var RX_QTY_ = /(\d|½|¼|¾|⅓|secubit|sedikit|segenggam|secukup|ikut suka|to taste)\s*(g|gm|gram|kg|ml|l|liter|sudu|sb|sk|cawan|cwn|cup|tbsp|tsp|biji|ulas|helai|batang|keping|ekor|inci|cm|tin|paket|peket|bungkus|ikat|genggam|pcs|kotak|mangkuk|senduk|secukup)?/i;
var RX_JUNK_ = /^(#|@|follow|ikuti|like|share|kongsi|subscribe|link|pautan|klik|resepi penuh|full recipe|music|original sound|bunyi asal)/i;

function cleanLine_(l) {
  return String(l || '').replace(/#[\w\u00C0-\uFFEF]+/g, '').replace(/^[\s\-–—•·*▪◦●○✓✔☑️✅➡️👉🔸🔹⭐️🌟💥🔥•●]+/u, '')
    .replace(/^\(?\d{1,2}[\.\)]\s*/, '').replace(/\s+/g, ' ').trim();
}

function parseRecipeText_(text) {
  var raw = String(text || '').replace(/\r/g, '').replace(/\\n/g, '\n');
  // Tajuk bahagian dalam baris yang sama ("... Bahan: 2 cawan nasi, ... Cara: 1. ...") -> baris sendiri
  raw = raw.replace(/(^|[\s.!,)])((bahan[- ]?bahan|bahan|ingredients?|ramuan|cara[- ]?cara|cara memasak|cara masak|cara membuat|cara|langkah[- ]?langkah|langkah|steps?|method)\s*:)/gi, '$1\n$2\n');
  // Kapsyen sebaris: pecahkan pada penanda biasa
  if (raw.split('\n').length < 3) raw = raw.replace(/\s(?=(\d{1,2}[\.\)]\s))/g, '\n').replace(/\s*[•▪●]\s*/g, '\n').replace(/\s*-\s(?=\S)/g, '\n- ');
  var lines = raw.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
  var ings = [], steps = [], mode = '', title = '';
  lines.forEach(function (l) {
    var c = cleanLine_(l);
    if (!c || RX_JUNK_.test(l.trim())) return;
    if (RX_ING_HEAD_.test(l) && c.length < 40) {
      mode = 'ing';
      var sub = c.replace(/^(bahan[- ]?bahan|bahan|ingredients?|ramuan)\s*[:\-]?\s*/i, '');
      if (sub && !/^[:\-]?$/.test(sub) && sub.length < 30 && !/^(bahan|ingredients?)$/i.test(c)) ings.push('— ' + sub.replace(/[:\-]\s*$/, '') + ' —');
      return;
    }
    if (RX_STEP_HEAD_.test(l) && c.length < 40) { mode = 'step'; return; }
    if (mode === 'ing') {
      // Bahan dalam satu baris dipisah koma
      var parts = c.split(/\s*[,;]\s*/).filter(Boolean);
      if (parts.length >= 2 && parts.every(function (x) { return x.split(' ').length <= 8; })) ings = ings.concat(parts.map(function (x) { return x.replace(/\.$/, ''); }));
      else ings.push(c);
      return;
    }
    if (mode === 'step') {
      l.split(/\s+(?=\d{1,2}[\.\)]\s)/).forEach(function (x) { x = cleanLine_(x); if (x) steps.push(x); });
      return;
    }
    // Tiada tajuk bahagian: teka berdasarkan bentuk baris
    if (/^\d{1,2}[\.\)]\s/.test(l.trim()) && c.split(' ').length > 4) steps.push(c);
    else if (RX_QTY_.test(c) && c.length <= 70 && c.split(' ').length <= 10) ings.push(c);
    else if (!title && c.length >= 4 && c.length <= 80) title = c;
  });
  // Buang penanda kumpulan kosong di hujung
  ings = ings.filter(function (x, i) { return !(/^— .* —$/.test(x) && (i === ings.length - 1 || /^— .* —$/.test(ings[i + 1]))); });
  return { title: title, ingredients: ings.slice(0, 60), steps: steps.slice(0, 40) };
}

// ---------- schema.org/Recipe ----------
function findRecipeLd_(html) {
  var out = null, re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi, m;
  function walk(o) {
    if (!o || out) return;
    if (Array.isArray(o)) { o.forEach(walk); return; }
    if (typeof o !== 'object') return;
    var t = o['@type'];
    if (t === 'Recipe' || (Array.isArray(t) && t.indexOf('Recipe') > -1)) { out = o; return; }
    if (o['@graph']) walk(o['@graph']);
    if (o.mainEntity) walk(o.mainEntity);
  }
  while ((m = re.exec(html)) !== null && !out) {
    try { walk(JSON.parse(m[1].trim())); } catch (e) {}
  }
  return out;
}
function ldSteps_(ins) {
  var out = [];
  (function walk(x) {
    if (!x) return;
    if (typeof x === 'string') { stripTags_(x).split(/\n+/).forEach(function (s) { s = s.trim(); if (s) out.push(s); }); return; }
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (x.itemListElement) { if (x.name) out.push('— ' + stripTags_(x.name) + ' —'); walk(x.itemListElement); return; }
    if (x.text) walk(x.text); else if (x.name) walk(x.name);
  })(ins);
  return out;
}

function importRecipe(url, pastedText) {
  return api_(function () {
    url = String(url || '').trim();
    var text = String(pastedText || '').trim();
    if (!url && !text) throw new Error('Masukkan pautan atau tampal teks resepi.');
    var res = { title: '', ingredients: [], steps: [], source: '', platform: 'Teks', warning: '' };
    var caption = '';

    if (url) {
      url = cleanUrl_(url);
      try { url = resolveUrl_(url); } catch (e) {}
      res.source = url;
      var host = url.replace(/^https?:\/\//i, '').split('/')[0].toLowerCase();
      try {
        if (/tiktok\.com$/.test(host)) {
          res.platform = 'TikTok';
          var j = JSON.parse(fetchText_('https://www.tiktok.com/oembed?url=' + encodeURIComponent(url)));
          caption = j.title || '';
          res.title = '';
          if (j.author_name) res.author = j.author_name;
        } else if (/(^|\.)youtube\.com$|youtu\.be$/.test(host)) {
          res.platform = 'YouTube';
          var yh = fetchText_(url);
          var dm = yh.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
          caption = dm ? JSON.parse('"' + dm[1] + '"') : metaContent_(yh, 'og:description');
          res.title = metaContent_(yh, 'og:title');
        } else if (/(facebook\.com|fb\.watch|fb\.com|instagram\.com)$/.test(host)) {
          res.platform = /instagram/.test(host) ? 'Instagram' : 'Facebook';
          // Facebook & Instagram memaparkan kapsyen dalam tag og: kepada pembaca pautan
          var fh = fetchText_(url, 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)');
          caption = metaContent_(fh, 'og:description') || metaContent_(fh, 'description');
          res.title = metaContent_(fh, 'og:title').replace(/\s*[|\-]\s*(Facebook|Instagram).*$/i, '');
        } else {
          res.platform = 'Laman web';
          var html = fetchText_(url);
          var ld = findRecipeLd_(html);
          if (ld) {
            res.title = stripTags_(ld.name || '');
            res.ingredients = (ld.recipeIngredient || ld.ingredients || []).map(function (x) { return stripTags_(x); }).filter(Boolean);
            res.steps = ldSteps_(ld.recipeInstructions);
          } else {
            res.title = metaContent_(html, 'og:title') || stripTags_((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
            var body = (html.match(/<body[\s\S]*<\/body>/i) || [html])[0]
              .replace(/<(script|style|noscript|svg|nav|footer|header|form)[\s\S]*?<\/\1>/gi, ' ');
            caption = stripTags_(body);
          }
        }
      } catch (e) {
        res.warning = res.platform + ' tidak dapat dibaca (' + e.message + '). Tampal teks kapsyen di ruangan teks dan cuba lagi.';
      }
    }

    var src = (text ? text + '\n' : '') + (res.ingredients.length ? '' : caption);
    if (src && (!res.ingredients.length || !res.steps.length)) {
      var p = parseRecipeText_(src);
      if (!res.ingredients.length) res.ingredients = p.ingredients;
      if (!res.steps.length) res.steps = p.steps;
      if (!res.title) res.title = p.title;
    }
    res.title = str_(res.title.replace(/#[\w\u00C0-\uFFEF]+/g, ''), 100);
    res.ingredients = res.ingredients.map(function (x) { return str_(x, 150); }).filter(Boolean);
    res.steps = res.steps.map(function (x) { return str_(x, 600); }).filter(Boolean);
    res.caption = str_(caption || text, 3000);
    if (!res.ingredients.length && !res.steps.length && !res.warning) {
      res.warning = 'Bahan dan cara tidak dijumpai. Semak kapsyen di bawah dan isi sendiri, atau tampal teks resepi.';
    }
    return { success: true, recipe: res };
  });
}


// ==========================================
// IMBAS RESIT (OCR) -> BELANJA + INVENTORI + SHOPPING
// ==========================================
// Gambar resit dibaca menggunakan OCR Google Drive (perlu "Drive API" dalam Services),
// kemudian kedai, tarikh, jumlah dan senarai barang dikenal pasti secara automatik.
// Pengguna menyemak & membetulkan hasil sebelum disimpan.

function receiptFolder_() {
  var id = prop_('RECEIPT_FOLDER_ID'), folder = null;
  if (id) { try { folder = DriveApp.getFolderById(id); if (folder.isTrashed()) folder = null; } catch (e) { folder = null; } }
  if (!folder) {
    folder = DriveApp.createFolder('Hub Rumah Tangga - Resit');
    PropertiesService.getScriptProperties().setProperty('RECEIPT_FOLDER_ID', folder.getId());
  }
  return folder;
}

var RX_PRICE_END_ = /^(.*?)\s+(?:RM\s*)?(-?\d{1,5}[.,]\d{2})\s*(?:[A-Z*#]{1,2})?$/;
var RX_PRICE_ONLY_ = /^(?:RM\s*)?(-?\d{1,5}[.,]\d{2})\s*(?:[A-Z*#]{1,2})?$/;
var RX_QTY_LINE_ = /^(\d{1,3}(?:[.,]\d{1,3})?)\s*(?:x|X|@|\*|pcs|PCS|unit|kg|KG)\s*(?:RM\s*)?(\d{1,5}[.,]\d{2})(?:\s+(?:RM\s*)?(-?\d{1,5}[.,]\d{2}))?/;
var RX_SKIP_ = /(tel\b|telefon|phone|fax|gst|sst|tax|cukai|invoice|invois|cashier|juruwang|kaunter|counter|receipt|resit|no\.?\s*:|tarikh|date|time|masa|member|ahli|point|mata|change|baki|cash|tunai|card|kad|visa|master|debit|credit|kredit|rounding|pembundaran|tendered|bayaran|payment|e-?wallet|tng|touch ?n ?go|grabpay|boost|duitnow|qr|thank|terima kasih|www\.|http|reg\.? ?no|co\.? ?no|sdn|bhd|enterprise|trading|item\(s\)|qty|kuantiti|subtotal|sub total|total|jumlah|amount|saving|jimat|discount|diskaun|voucher|baucar)/i;
var RX_TOTAL_ = /(grand\s*total|rounded\s*total|net\s*total|total\s*(sale|amount|due|payable|rm)?|jumlah(\s*(besar|bersih|perlu dibayar|keseluruhan))?|amount\s*due|nett?)/i;
var RX_NOT_TOTAL_ = /(sub\s*-?\s*total|total\s*(qty|quantity|item|items|kuantiti|saving|discount)|jumlah\s*(item|barang|kuantiti|jimat))/i;

function money_(s) { return Math.round(Number(String(s).replace(',', '.')) * 100) / 100; }

// Peraturan meneka kategori, disemak mengikut susunan. Borang app menggunakan senarai yang sama (tekaanKat_).
var TEKA_KAT_ = [
  [/petrol|ron ?9[57]|diesel|petronas|shell|caltex|petron|\bbhp\b|parking|letak kereta|\btol\b|toll|tayar|bengkel|workshop/i, 'Kenderaan'],
  [/restoran|restaurant|cafe|café|kopitiam|mamak|kfc|mcdonald|mcd|pizza|nasi kandar|grabfood|foodpanda|starbucks|tealive|zus|domino|subway|burger|bistro|kedai makan/i, 'Makan Luar'],
  [/farmasi|pharmacy|guardian|watsons|caring|big pharmacy|aa pharmacy|klinik|clinic|hospital|ubat|panadol|vitamin/i, 'Kesihatan'],
  [/pampers|diaper|lampin|mamypoko|drypers|huggies|susu tepung|formula|baby|bayi|mothercare|anakku|pureen/i, 'Anak'],
  [/mr\.? ?diy|ikea|harvey|courts|hardware|perkakasan|ace hardware|eco-?shop|daiso|lampu|mentol/i, 'Rumah'],
  [/buku|book|popular|mph|alat tulis|stationery|yuran|tuisyen/i, 'Pendidikan'],
  [/tnb|tenaga|syabas|air selangor|unifi|maxis|celcom|digi|astro|indah water|cukai pintu/i, 'Bil']
];
function guessCategory_(text) {
  var t = String(text || '');
  for (var i = 0; i < TEKA_KAT_.length; i++) if (TEKA_KAT_[i][0].test(t)) return TEKA_KAT_[i][1];
  return 'Dapur';
}
// Untuk borang app: peraturan sebagai teks, dan kategori terakhir bagi setiap catatan yang pernah direkod
function tekaanKat_(txns, cats) {
  var ada = {}, pernah = {}, n = 0;
  cats.forEach(function (k) { if (k.kind !== 'Pendapatan') ada[k.name] = 1; });
  for (var i = txns.length - 1; i >= 0 && n < 400; i--) {
    var t = txns[i], c = String(t.note || '').toLowerCase().trim();
    if (!c || c.length > 60 || txType_(t) !== 'Perbelanjaan' || !ada[t.category] || t.category === 'Ansuran & Hutang' || pernah.hasOwnProperty(c)) continue;
    pernah[c] = t.category; n++;
  }
  var ps = [[MAKAN_RE_, 'Makan Luar'], [MINYAK_RE_, ada['Minyak & Tol'] ? 'Minyak & Tol' : 'Kenderaan']].concat(TEKA_KAT_, [[NT_DAPUR_RE_, 'Dapur']]);
  return { pernah: pernah, aturan: ps.filter(function (x) { return ada[x[1]]; }).map(function (x) { return [x[0].source, x[1]]; }) };
}

// Teks resit biasanya HURUF BESAR. Tukar kepada Huruf Awal Besar, dengan pengecualian:
// unit sukatan kekal kecil (1.2kg, 500ml), singkatan dikenali kekal besar (UHT, KFC, RON95),
// dan kata hubung di tengah kekal kecil (dan, dengan, of, &).
var KEEP_UPPER_ = ['UHT', 'KFC', 'DIY', 'MR', 'TNB', 'TNG', 'RON95', 'RON97', 'SST', 'GST', 'ABC', 'BBQ', 'LED', 'USB', 'AA', 'AAA',
  'XL', 'XXL', 'XS', 'S', 'M', 'L', 'MPV', 'UK', 'USA', 'IKEA', 'AEON', 'MYDIN', 'TF', 'AFC', 'NSK', 'DHL', 'PC', 'TV', 'HD', 'CNY', 'PWP', 'BOGO', 'B1F1'];
var UNIT_LOWER_ = /^(\d+(?:[.,]\d+)?)(kg|g|gm|gram|mg|ml|l|ltr|cl|pcs|pc|s|x|cm|mm|m|inci|in|oz|lb)$/i;
var SMALL_WORDS_ = ['dan', 'dengan', 'untuk', 'atau', 'di', 'ke', 'of', 'and', 'with', 'for', 'the', 'in', 'a', '&'];

function smartCase_(text) {
  var t = String(text || '');
  var letters = t.replace(/[^A-Za-z]/g, '');
  if (letters.length < 2 || letters !== letters.toUpperCase()) return t;   // sudah huruf campur: biarkan
  return t.split(/(\s+)/).map(function (w, i) {
    if (/^\s+$/.test(w) || !w) return w;
    var core = w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');
    if (KEEP_UPPER_.indexOf(core.toUpperCase()) > -1 && core.length > 1) return w;
    if (UNIT_LOWER_.test(core)) return w.toLowerCase().replace(/(\d)(l|ltr)\b/, '$1L');   // 500ml, 1.2kg, 1L
    if (/^x\d+$/i.test(core)) return w.toLowerCase();                                          // x2
    if (/^\d+x\d+/i.test(core)) return w.toLowerCase();
    var lw = w.toLowerCase();
    if (i > 0 && SMALL_WORDS_.indexOf(core.toLowerCase()) > -1) return lw;
    // Huruf pertama selepas tanda baca pembuka, cth. "(ayam)" -> "(Ayam)", "d'lima" -> "D'lima"
    return lw.replace(/[a-z]/, function (c) { return c.toUpperCase(); });
  }).join('');
}

function cleanItemName_(n) {
  return String(n || '').replace(/^\d{5,}\s*/, '').replace(/\s+\d{6,}$/, '').replace(/^[\-*#.\s]+/, '')
    .replace(/\s{2,}/g, ' ').trim().substring(0, 80);
}
function niceItemName_(n) { return smartCase_(cleanItemName_(n)); }

function parseReceipt_(text) {
  var lines = String(text || '').replace(/\r/g, '').split('\n').map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
  var res = { store: '', date: '', total: '', items: [] };

  // Kedai: baris pertama yang bermakna
  for (var i = 0; i < Math.min(lines.length, 6); i++) {
    if ((lines[i].match(/[A-Za-z]/g) || []).length >= 3 && !/^(tax|cash|official|receipt|resit|invoice|simplified)/i.test(lines[i])) { res.store = lines[i].substring(0, 60); break; }
  }

  // Tarikh (guna pengekstrak tarikh acara); tolak tarikh masa depan
  try {
    var ex = extractDates_(text), today = todayKey_();
    for (var d = 0; d < ex.dates.length; d++) {
      var k = fmt_(ex.dates[d], 'yyyy-MM-dd');
      if (k <= today && k >= addDays_(today, -400)) { res.date = k; break; }
    }
  } catch (e) {}

  // Jumlah: amaun terbesar pada baris berlabel "total/jumlah" (bukan subtotal/qty)
  var totalIdx = -1, best = 0;
  lines.forEach(function (l, idx) {
    if (!RX_TOTAL_.test(l) || RX_NOT_TOTAL_.test(l)) return;
    var m = l.match(/(-?\d{1,5}[.,]\d{2})\s*$/) || ((lines[idx + 1] || '').match(RX_PRICE_ONLY_));
    if (m) {
      var v = money_(m[1]);
      if (v > best) { best = v; }
      if (totalIdx < 0) totalIdx = idx;
    }
  });
  if (best > 0) res.total = best;

  // Barang: kawasan sebelum baris subtotal/total pertama
  var endIdx = lines.length;
  for (var j = 0; j < lines.length; j++) { if (/sub\s*-?\s*total|^total|^jumlah|grand total/i.test(lines[j])) { endIdx = j; break; } }
  var startIdx = 0;
  for (var q = 0; q < Math.min(endIdx, 15); q++) { if (/(date|tarikh|time|masa|cashier|juruwang|invoice|receipt no|resit no|no\. ?resit|bill no)/i.test(lines[q])) startIdx = q + 1; }

  var items = [], pendingName = '', names = [], prices = [];
  for (var n = startIdx; n < endIdx; n++) {
    var l = lines[n], m1;
    if ((m1 = l.match(RX_QTY_LINE_))) {
      var qty = Number(m1[1].replace(',', '.')) || 1, unit = money_(m1[2]), amt = m1[3] ? money_(m1[3]) : Math.round(qty * unit * 100) / 100;
      if (pendingName) { items.push({ name: pendingName, qty: qty, price: amt }); pendingName = ''; names.pop(); }
      else if (items.length) { var last = items[items.length - 1]; last.qty = qty; if (m1[3]) last.price = amt; }
      continue;
    }
    if (RX_SKIP_.test(l)) { pendingName = ''; continue; }
    if ((m1 = l.match(RX_PRICE_END_)) && /[A-Za-z]{2,}/.test(m1[1])) {
      var nm = cleanItemName_(m1[1]);
      var pr = money_(m1[2]);
      if (nm && pr !== 0) {
        if (pendingName && nm.length < 4) { nm = pendingName; names.pop(); }
        items.push({ name: nm, qty: 1, price: pr });
        pendingName = '';
      }
      continue;
    }
    if ((m1 = l.match(RX_PRICE_ONLY_))) {
      // Satu nama menunggu -> pasangkan terus. Beberapa nama berturut-turut -> lajur terpisah, padankan kemudian.
      if (names.length === 1 && !prices.length) { items.push({ name: names[0], qty: 1, price: money_(m1[1]) }); names = []; }
      else prices.push(money_(m1[1]));
      pendingName = '';
      continue;
    }
    if (/[A-Za-z]{3,}/.test(l) && l.length <= 60) { pendingName = cleanItemName_(l); names.push(pendingName); }
    else pendingName = '';
  }
  // OCR memisahkan lajur nama & harga: padankan mengikut susunan
  for (var z = 0; z < Math.min(names.length, prices.length); z++) items.push({ name: names[z], qty: 1, price: prices[z] });
  res.items = items.filter(function (it) { return it.name && it.price > 0; }).slice(0, 80);
  if (!res.total && res.items.length) res.total = Math.round(res.items.reduce(function (s, it) { return s + it.price; }, 0) * 100) / 100;
  // Kategori: ikut kedai dahulu, jika tidak ikut kategori terbanyak dalam senarai barang
  res.category = guessCategory_(res.store);
  if (res.category === 'Dapur' && res.items.length) {
    var cnt = {};
    res.items.forEach(function (it) { var c = guessCategory_(it.name); cnt[c] = (cnt[c] || 0) + 1; });
    res.category = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
  }
  res.store = smartCase_(res.store.replace(/\s*(sdn\.?\s*bhd\.?|\(m\)|\(malaysia\))\s*/gi, ' ').replace(/\s{2,}/g, ' ').trim());
  res.items.forEach(function (it) { it.name = smartCase_(it.name); });
  return res;
}

function scanReceipt(b64, mime) {
  return api_(function () {
    var s = String(b64 || '');
    if (!s) throw new Error('Tiada gambar.');
    if (s.length > 9000000) throw new Error('Gambar terlalu besar.');
    mime = /^image\/(png|jpe?g|webp|gif)$/i.test(String(mime || '')) ? mime : 'image/jpeg';
    var text = ocrImage_(s, mime);
    var r = parseReceipt_(text);
    var url = '';
    try {
      var f = receiptFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(s), mime,
        'Resit ' + (r.date || todayKey_()) + ' ' + str_(r.store, 40).replace(/[\\\/:*?"<>|]/g, '_') + '.jpg'));
      url = f.getUrl();
    } catch (e) {}
    r.receipt = url;
    r.rawText = String(text || '').substring(0, 4000);
    return { success: true, receipt: r };
  });
}

// Simpan gambar resit dalam Drive sahaja (tanpa OCR). Untuk pilihan "Jumlah sahaja".
function uploadReceipt(b64, mime) {
  return api_(function () {
    var s = String(b64 || '');
    if (!s) throw new Error('Tiada gambar.');
    if (s.length > 9000000) throw new Error('Gambar terlalu besar.');
    mime = /^image\/(png|jpe?g|webp|gif)$/i.test(String(mime || '')) ? mime : 'application/pdf' === String(mime) ? 'application/pdf' : 'image/jpeg';   // e-invois biasanya PDF
    var stamp = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HHmm');
    var f = receiptFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(s), mime,
      'Resit ' + stamp + ' ' + str_(CURRENT_WHO_, 10) + (mime === 'application/pdf' ? '.pdf' : '.jpg')));
    return { success: true, url: f.getUrl() };
  });
}

// p: { date, amount, category, store, who, account, receipt, items:[{name, qty, price, dest:'bahan'|'sayur'|'kering'|'anak'|''}], markShopping }
function saveReceipt(p) {
  return write_(function () {
    p = p || {};
    var items = (Array.isArray(p.items) ? p.items : []).slice(0, 100).map(function (it) {
      return { name: str_(it.name, 80), qty: Math.max(1, Math.min(999, Math.round(Number(it.qty) || 1))),
               price: Number(it.price) || 0, dest: DK_ZONES_.indexOf(it.dest) > -1 ? it.dest : '' };
    }).filter(function (it) { return it.name; });
    var list = items.map(function (it) { return it.name + (it.qty > 1 ? ' x' + it.qty : '') + ' - RM ' + it.price.toFixed(2); }).join('\n');
    var id = modInsert_('belanja', {
      date: p.date || todayKey_(), amount: p.amount, category: p.category, note: str_(p.store || 'Resit', 200),
      who: p.who, items: list, receipt: p.receipt ? cleanUrl_(p.receipt) : '',
      type: 'Perbelanjaan', pocket: 'Bersama',
      account: p.account || defaultAccount_(PIN_WHO_.indexOf(p.who) > -1 ? p.who : CURRENT_WHO_),
      tax: p.tax || '', taxAmt: p.taxAmt || '', taxWho: p.taxWho || ''
    });

    // DapurKu: barang dalam resit yang sepadan ditanda Ada (dan keluar dari Senarai Beli);
    // barang baharu dengan zon dipilih dicipta sebagai barang tetap. Item sekali beli yang sepadan dipadam.
    var added = 0, ticked = [], tanya = [];
    var dk = dkRows_();
    items.forEach(function (it) {
      var hit = dkMatch_(dk, it.name);
      if (hit && hit.kind === 'Sekali') {
        if (p.markShopping) { dkDeleteIds_([hit.id]); ticked.push(hit.name); dk = dk.filter(function (x) { return x.id !== hit.id; }); }
        hit = dkMatch_(dk.filter(function (x) { return x.kind !== 'Sekali'; }), it.name);
      }
      if (hit) {
        var wasBeli = hit.status !== 'Ada';
        dkTanya_(tanya, hit);
        dkPatch_(hit, { status: 'Ada', cart: '', expiry: '', price: it.price > 0 ? r2_(it.price / it.qty) : hit.price });
        if (wasBeli) ticked.push(hit.name);
        added++;
      } else if (it.dest) {
        var g = dkGuess_(it.name);
        var idB = modInsert_('dapur', { name: dkName_(it.name), zone: it.dest, lane: g.lane, status: 'Ada', price: it.price > 0 ? r2_(it.price / it.qty) : '',
                              kind: 'Tetap', updated: dkStamp_(), by: CURRENT_WHO_ });
        dkTanya_(tanya, { id: idB, name: dkName_(it.name), zone: it.dest, expiry: '' });
        added++;
      }
    });
    return { success: true, id: id, inventory: added, shopping: ticked, luput: dkTanyaSusun_(tanya) };
  });
}


// ==========================================
// FAIL CUKAI: belanja yang boleh dituntut, resit dan panduan mengisi borang BE
// ==========================================
// Belanja ditanda dengan medan tax (kod di bawah), taxAmt (sebahagian sahaja, pilihan) dan taxWho (siapa menuntut).
// tax = 'X' bermaksud sudah disemak dan tidak boleh dituntut. Jumlah tanpa transaksi (KWSP, PERKESO, SSPN, potongan
// gaji) disimpan dalam modul cukai.
// Had ialah bagi Tahun Taksiran 2026. be = ruang dalam Borang BE 2025 (rujukan; nombor boleh berubah dalam borang baharu).
// Sumber: Nota Penerangan BE 2025 (HASiL) dan Lampiran Langkah Cukai Belanjawan 2026 (MOF).
// SEMAK SEMULA setiap tahun apabila HASiL mengeluarkan borang baharu.
var CUKAI_TT_ = 2026;
var CUKAI_GRP_ = [
  { g: 'IBU', n: 'Perubatan & penjagaan ibu bapa', cap: 8000, be: 'G2' },
  { g: 'OKU', n: 'Peralatan sokongan OKU', cap: 6000, be: 'G3' },
  { g: 'BELAJAR', n: 'Yuran pengajian sendiri', cap: 7000, be: 'G5' },
  { g: 'SIHAT', n: 'Perubatan diri, pasangan & anak', cap: 10000, be: 'G6–G8' },
  { g: 'GAYA', n: 'Gaya hidup', cap: 2500, be: 'G9' },
  { g: 'SUKAN', n: 'Sukan', cap: 1000, be: 'G10' },
  { g: 'SUSU', n: 'Peralatan penyusuan', cap: 1000, be: 'G11' },
  { g: 'TASKA', n: 'Taska, tadika & transit', cap: 3000, be: 'G12' },
  { g: 'SSPN', n: 'Simpanan SSPN', cap: 8000, be: 'G13' },
  { g: 'NYAWA', n: 'Insurans nyawa / takaful & KWSP', cap: 7000, be: 'G17' },
  { g: 'PRS', n: 'Skim persaraan swasta (PRS)', cap: 3000, be: 'G18' },
  { g: 'INSMED', n: 'Insurans pendidikan & perubatan', cap: 4000, be: 'G19' },
  { g: 'PERKESO', n: 'PERKESO & SIP', cap: 350, be: 'G20' },
  { g: 'HIJAU', n: 'Pengecas EV, CCTV & sisa makanan', cap: 2500, be: 'G21' },
  { g: 'RUMAH', n: 'Faedah pinjaman rumah pertama', cap: 7000, be: 'G22' },
  { g: 'LANCONG', n: 'Pelancongan domestik', cap: 1000, be: '', tt: 2026 },
  { g: 'DERMA', n: 'Derma diluluskan', cap: null, be: 'Bahagian F', jenis: 'derma' },
  { g: 'ZAKAT', n: 'Zakat & fitrah', cap: null, be: 'Bahagian B', jenis: 'rebat' }
];
// k: kod, g: kumpulan, n: nama, cap: had kecil dalam kumpulan, h: syarat ringkas, d: dokumen yang perlu disimpan
var CUKAI_KAT_ = [
  { k: 'IBU', g: 'IBU', n: 'Rawatan, pergigian & penjaga ibu bapa', h: 'Ibu bapa atau datuk nenek tinggal di Malaysia dan dirawat di Malaysia.', d: 'Resit rasmi dan pengesahan pengamal perubatan berdaftar' },
  { k: 'IBU_SARING', g: 'IBU', n: 'Pemeriksaan penuh & vaksin ibu bapa', cap: 1000, h: 'Had RM1,000 dalam had RM8,000.', d: 'Resit klinik atau hospital' },
  { k: 'OKU', g: 'OKU', n: 'Peralatan sokongan OKU', h: 'OKU berdaftar dengan JKM. Cermin mata tidak termasuk.', d: 'Resit dan kad OKU' },
  { k: 'BELAJAR', g: 'BELAJAR', n: 'Yuran pengajian sendiri', h: 'Kursus dan institusi yang diiktiraf. Untuk diri sendiri sahaja.', d: 'Resit yuran institusi' },
  { k: 'KURSUS', g: 'BELAJAR', n: 'Kursus kemahiran sendiri', cap: 2000, h: 'Had RM2,000 dalam had RM7,000. Penganjur mesti diiktiraf.', d: 'Resit penganjur kursus' },
  { k: 'SAKIT', g: 'SIHAT', n: 'Penyakit serius', h: 'Contoh: kanser, buah pinggang, jantung. Rawatan biasa seperti demam tidak termasuk.', d: 'Resit dan perakuan pengamal perubatan berdaftar MPM' },
  { k: 'SUBUR', g: 'SIHAT', n: 'Rawatan kesuburan', h: 'Diri atau pasangan. Mesti berkahwin.', d: 'Resit dan perakuan pengamal perubatan berdaftar MPM' },
  { k: 'VAKSIN', g: 'SIHAT', n: 'Vaksin', cap: 1000, h: 'Vaksin yang berdaftar dengan KKM.', d: 'Resit yang menyatakan nama vaksin' },
  { k: 'GIGI', g: 'SIHAT', n: 'Pemeriksaan & rawatan gigi', cap: 1000, h: 'Doktor gigi berdaftar dengan Majlis Pergigian Malaysia.', d: 'Resit klinik gigi' },
  { k: 'SARING', g: 'SIHAT', n: 'Pemeriksaan penuh, saringan & kesihatan mental', cap: 1000, h: 'Termasuk alat ujian kendiri seperti glukometer.', d: 'Resit hospital, klinik atau farmasi' },
  { k: 'DIDIK', g: 'SIHAT', n: 'Kurang upaya pembelajaran anak', cap: 10000, h: 'Penilaian, intervensi awal atau pemulihan. Anak 18 tahun ke bawah.', d: 'Resit pengamal berdaftar' },
  { k: 'GAYA', g: 'GAYA', n: 'Buku, telefon, komputer, internet & kursus', h: 'Kegunaan sendiri, bukan perniagaan. Bil internet mesti atas nama yang menuntut.', d: 'Resit atau bil bulanan internet' },
  { k: 'SUKAN', g: 'SUKAN', n: 'Peralatan sukan, gim & fasiliti', h: 'Pakaian sukan tidak termasuk.', d: 'Resit kedai, gim atau penganjur' },
  { k: 'SUSU', g: 'SUSU', n: 'Peralatan penyusuan susu ibu', h: 'Isteri sahaja, anak 2 tahun ke bawah, sekali setiap 2 tahun taksiran.', d: 'Resit pembelian' },
  { k: 'TASKA', g: 'TASKA', n: 'Yuran taska, tadika atau transit', h: 'Tempat berdaftar. Taska dan tadika: anak 6 tahun ke bawah. Transit: 12 tahun ke bawah. Suami atau isteri sahaja, bukan kedua-duanya.', d: 'Resit yuran bulanan dan sijil lahir atau MyKid' },
  { k: 'SSPN', g: 'SSPN', n: 'Simpanan bersih SSPN', h: 'Jumlah simpanan tolak pengeluaran dalam tahun yang sama.', d: 'Penyata SSPN' },
  { k: 'NYAWA', g: 'NYAWA', n: 'Insurans nyawa / takaful keluarga', cap: 3000, h: 'Termasuk polisi anak mulai 2026. Penjawat awam berpencen mempunyai kiraan had yang berbeza: semak nota G17.', d: 'Penyata premium tahunan' },
  { k: 'KWSP', g: 'NYAWA', n: 'Caruman KWSP', cap: 4000, h: 'Ambil jumlah daripada borang EA.', d: 'Borang EA atau penyata KWSP' },
  { k: 'PRS', g: 'PRS', n: 'PRS atau anuiti tertunda', h: '', d: 'Penyata PRS' },
  { k: 'INSMED', g: 'INSMED', n: 'Insurans perubatan atau pendidikan', h: 'Kad perubatan: bahagian premium perubatan sahaja.', d: 'Penyata premium tahunan' },
  { k: 'PERKESO', g: 'PERKESO', n: 'Caruman PERKESO & SIP', h: 'Ambil jumlah daripada borang EA atau slip gaji.', d: 'Borang EA' },
  { k: 'HIJAU', g: 'HIJAU', n: 'Pengecas EV, CCTV, mesin kompos atau pengisar sisa', h: 'Kegunaan rumah. CCTV dan pengisar: sekali dalam 2026–2027. Kompos: sekali setiap 3 tahun.', d: 'Resit pembelian' },
  { k: 'RUMAH', g: 'RUMAH', n: 'Faedah pinjaman rumah pertama', h: 'SPA 1 Jan 2025 hingga 31 Dis 2027 dan didiami sendiri. Had RM7,000 jika harga sehingga RM500,000, atau RM5,000 jika sehingga RM750,000.', d: 'Penyata faedah bank dan SPA' },
  { k: 'LANCONG', g: 'LANCONG', n: 'Tiket masuk tempat pelancongan & budaya', h: 'Muzium, zoo, taman tema, program seni. Hotel dan pengangkutan tidak termasuk.', d: 'Resit atau tiket masuk' },
  { k: 'DERMA', g: 'DERMA', n: 'Derma kepada institusi diluluskan', h: 'Institusi yang diluluskan HASiL. Ditolak daripada pendapatan, bukan pelepasan. Ada had peratus.', d: 'Resit rasmi dengan nombor kelulusan' },
  { k: 'ZAKAT', g: 'ZAKAT', n: 'Zakat & fitrah', h: 'Rebat: menolak cukai ringgit demi ringgit. Zakat potongan gaji ada dalam borang EA.', d: 'Resit pusat zakat atau borang EA' }
];
function cukaiKat_(k) { return CUKAI_KAT_.filter(function (c) { return c.k === k; })[0] || null; }

MODULES_.cukai = {
  title: 'Cukai (jumlah daripada penyata)', sheet: 'Cukai_Penyata', prefix: 'ck_',
  titleOf: function (o) { var c = cukaiKat_(o.code); return (c ? c.n : o.code) + ' ' + o.year + ' (RM ' + Number(o.amount || 0).toFixed(2) + ')'; },
  fields: [
    fld_('year', 'Tahun taksiran', 'num', { req: true, fmt: '0' }),
    fld_('who', 'Dituntut oleh', 'select', { opts: ['Suami', 'Isteri'] }),
    fld_('code', 'Jenis', 'text', { req: true, max: 20 }),
    fld_('amount', 'Jumlah (RM)', 'num', { req: true, fmt: '0.00' }),
    fld_('note', 'Catatan', 'text', { max: 200 }),
    fld_('link', 'Penyata', 'url', {})
  ],
  beforeSave: function (v) {
    if (!cukaiKat_(v.code)) throw new Error('Jenis pelepasan tidak sah.');
    if (!(v.year >= 2020 && v.year <= 2100)) throw new Error('Tahun tidak sah.');
  }
};

// Kemaskan medan cukai pada satu belanja sebelum disimpan
function cukaiKemas_(v) {
  if (v.type && v.type !== 'Perbelanjaan') v.tax = '';
  if (v.tax && v.tax !== 'X' && !cukaiKat_(v.tax)) v.tax = '';
  if (!v.tax || v.tax === 'X') { v.taxAmt = ''; v.taxWho = ''; return v; }
  if (PIN_WHO_.indexOf(v.taxWho) < 0) v.taxWho = PIN_WHO_.indexOf(v.who) > -1 ? v.who : (CURRENT_WHO_ || 'Suami');
  if (v.taxAmt !== '' && v.taxAmt != null && Number(v.taxAmt) >= Number(v.amount)) v.taxAmt = '';   // kosong = jumlah penuh
  return v;
}
function cukaiAmaun_(t) { return r2_(t.taxAmt === '' || t.taxAmt == null ? t.amount : Math.min(Number(t.taxAmt) || 0, Number(t.amount) || 0)); }

// Teka jenis pelepasan daripada catatan, barang dan kategori. Cadangan sahaja; pengguna mesti mengesahkan.
var CUKAI_TEKA_ = [
  ['ZAKAT', /\b(zakat|fitrah)\b/],
  ['TASKA', /\b(taska|tadika|tabika|nurser[iy]|kindergarten|pusat jagaan|transit)\b/],
  ['SSPN', /\bsspn\b/],
  ['PRS', /\bprs\b|persaraan swasta/],
  ['VAKSIN', /\b(vaksin|vaccine|vaccination|imunisasi)\b/],
  ['GIGI', /\b(gigi|dental|dentist|pergigian)\b/],
  ['SARING', /\b(saringan|medical check|check-?up|pemeriksaan penuh|glukometer|glucometer|kaunseling|psikologi)\b/],
  ['INSMED', /\b(medical card|kad perubatan)\b|(insurans|takaful) (perubatan|pendidikan|hospital)/],
  ['SUSU', /\b(pam susu|breast ?pump|spectra)\b/],
  ['HIJAU', /\b(cctv|ev charger|pengecas ev|kompos|composter)\b/],
  ['LANCONG', /\b(zoo|muzium|museum|taman tema|theme park|water ?park|legoland|aquaria|sunway lagoon|taman negara|geopark)\b/],
  ['SUKAN', /\b(gym|gim|decathlon|futsal|badminton|raket|dumbbell|treadmill|kolam renang|yuran larian)\b/],
  ['GAYA', /\b(buku|popular|mph|kinokuniya|bookstore|laptop|komputer|computer|ipad|iphone|tablet|smartphone|telefon bimbit|unifi|internet|broadband|jalur lebar|surat khabar|majalah)\b/],
  ['NYAWA', /\b(takaful|insurans|insurance|prudential|great eastern|etiqa|allianz|\baia\b)\b/],
  ['BELAJAR', /yuran (universiti|pengajian|semester|sarjana|master|phd|ijazah)/],
  ['DERMA', /\b(derma|waqaf|wakaf|tabung bencana)\b/]
];
var CUKAI_BUKAN_ = /buku latihan|buku tulis|ubat gigi|berus gigi/g;
function cukaiTeka_(t) {
  if (txType_(t) !== 'Perbelanjaan') return '';
  // Bayaran hutang dan minyak tidak pernah boleh dituntut; insurans atau servis kenderaan juga tidak
  if (/^(HUTANG|KAD):/.test(t.ref || '') || t.category === 'Kenderaan' || t.category === 'Minyak & Tol' || t.category === 'Ansuran & Hutang') return '';
  var s = (String(t.note || '') + ' ' + (t.category === 'Dapur' ? '' : String(t.items || ''))).toLowerCase().replace(CUKAI_BUKAN_, ' ');
  if (/kereta|motosikal|\bmotor\b|road ?tax|kenderaan/.test(s)) return '';
  for (var i = 0; i < CUKAI_TEKA_.length; i++) if (CUKAI_TEKA_[i][1].test(s)) return CUKAI_TEKA_[i][0];
  return '';
}

// Pengiraan tulen. list: [{ k, amt }] bagi seorang. Pulangan ikut kumpulan: dibelanjakan dan jumlah untuk diisi (selepas had).
function cukaiKira_(list, year) {
  var by = {};
  list.forEach(function (x) { by[x.k] = r2_((by[x.k] || 0) + (Number(x.amt) || 0)); });
  return CUKAI_GRP_.filter(function (g) { return !g.tt || g.tt === year; }).map(function (g) {
    var spent = 0, isi = 0, kat = CUKAI_KAT_.filter(function (c) { return c.g === g.g; }).map(function (c) {
      var s = by[c.k] || 0, a = c.cap ? Math.min(s, c.cap) : s;
      spent += s; isi += a;
      return { k: c.k, spent: r2_(s), isi: r2_(a) };
    });
    return { g: g.g, spent: r2_(spent), isi: r2_(g.cap == null ? isi : Math.min(isi, g.cap)), kat: kat };
  });
}

function cukaiTahun_(y) {
  y = Math.round(Number(y)) || Number(todayKey_().substring(0, 4));
  if (y < 2020 || y > 2100) throw new Error('Tahun tidak sah.');
  return y;
}

// Semua rekod bertanda bagi satu tahun: belanja dan jumlah daripada penyata
function cukaiRekod_(year) {
  var ys = String(year), rawat = null, out = [], teka = [], tahun = {};
  modRows_('belanja').forEach(function (t) {
    var y = String(t.date).substring(0, 4);
    if (/^\d{4}$/.test(y)) tahun[y] = 1;
    if (y !== ys || txType_(t) !== 'Perbelanjaan') return;
    // Resit rawatan disimpan pada rekod Kesihatan, bukan pada belanja
    var files = t.receipt ? [t.receipt] : [], m = /^SIHAT:(.+)$/.exec(t.ref || '');
    if (m) {
      if (!rawat) { rawat = {}; modRows_('rawatan').forEach(function (r) { rawat[r.id] = r; }); }
      if (rawat[m[1]]) dokFiles_(rawat[m[1]]).forEach(function (f) { files.push(f.u); });
    }
    if (t.tax === 'X') return;
    if (t.tax) { out.push({ id: t.id, k: t.tax, who: t.taxWho || t.who || 'Suami', amt: cukaiAmaun_(t), date: t.date, note: t.note || t.category, files: files, rec: t }); return; }
    var g = cukaiTeka_(t);
    if (g) teka.push({ id: t.id, k: g, who: t.who || CURRENT_WHO_, date: t.date, note: t.note || t.category, amt: Number(t.amount) || 0, files: files, rec: t });
  });
  modRows_('cukai').forEach(function (o) {
    tahun[o.year] = 1;
    if (Number(o.year) !== year) return;
    out.push({ id: o.id, k: o.code, who: o.who, amt: Number(o.amount) || 0, date: '', note: o.note || 'Daripada penyata', files: o.link ? [o.link] : [], manual: true, rec: o });
  });
  out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  teka.sort(function (a, b) { return b.amt - a.amt; });
  return { list: out.filter(function (x) { return cukaiKat_(x.k); }), teka: teka, tahun: tahun };
}

function cukaiData(year) {
  return api_(function () {
    year = cukaiTahun_(year);
    var r = cukaiRekod_(year), now = Number(todayKey_().substring(0, 4)), kira = {};
    r.tahun[now] = 1;
    PIN_WHO_.forEach(function (w) { kira[w] = cukaiKira_(r.list.filter(function (x) { return x.who === w; }).map(function (x) { return { k: x.k, amt: x.amt }; }), year); });
    var akhir = year + '-12-31', anak = modRows_('anak').filter(function (a) { return a.birth && a.birth <= akhir && diffDays_(a.birth, akhir) < 18 * 365.25; }).map(function (a) { return a.name; });
    var kumpul = {}; try { kumpul = JSON.parse(prop_('CUKAI_KUMPUL_' + year) || '{}') || {}; } catch (e) {}
    return { success: true, year: year, tt: CUKAI_TT_, today: todayKey_(), years: Object.keys(r.tahun).map(Number).filter(function (y) { return y <= now; }).sort(function (a, b) { return b - a; }),
             grp: CUKAI_GRP_, kat: CUKAI_KAT_, list: r.list, teka: r.teka.slice(0, 40), tekaN: r.teka.length, kira: kira, anak: anak, kumpul: kumpul };
  });
}

// Tanda (atau tolak dengan 'X', atau kosongkan dengan '') satu belanja
function cukaiTanda(id, p) {
  return write_(function () {
    p = p || {};
    var row = findRow_(getSheet_(modCfg_('belanja')), id), o = row ? modFindObj_('belanja', id) : null;
    if (!o) throw new Error('Transaksi tidak dijumpai.');
    o.tax = str_(p.tax, 20); o.taxWho = str_(p.who, 20); o.taxAmt = p.amt === undefined ? '' : p.amt;
    modWriteObj_('belanja', row, cukaiKemas_(o));
    return { success: true };
  });
}

// ---------- Kumpul resit ----------
// Salinan semua resit disusun dalam Drive: Hub Rumah Tangga - Cukai / Cukai 2026 / Suami / G9 Gaya hidup / ...
// Boleh dijalankan berulang kali: hanya resit baharu disalin. Salinan bagi rekod yang tidak lagi ditanda dibuang.
// Fail lain yang anda letak sendiri dalam folder itu tidak disentuh.
var CUKAI_MS_ = 240000;   // had masa satu larian (had Apps Script ialah 6 minit)
var CUKAI_FAIL_RE_ = / #[A-Za-z0-9_-]{8}\.[a-z0-9]{2,5}$/i;
function cukaiFolderAkar_() {
  var id = prop_('CUKAI_FOLDER_ID'), f = null;
  if (id) { try { f = DriveApp.getFolderById(id); if (f.isTrashed()) f = null; } catch (e) { f = null; } }
  if (!f) { f = DriveApp.createFolder('Hub Rumah Tangga - Cukai'); PropertiesService.getScriptProperties().setProperty('CUKAI_FOLDER_ID', f.getId()); }
  return f;
}
function cukaiSub_(parent, name) { var it = parent.getFoldersByName(name); return it.hasNext() ? it.next() : parent.createFolder(name); }
function cukaiNama_(s, n) { return String(s || '').replace(/[\\\/:*?"<>|#\r\n]/g, ' ').replace(/\s{2,}/g, ' ').trim().substring(0, n).trim(); }

function cukaiKumpul(year) {
  return api_(function () {
    year = cukaiTahun_(year);
    var cache = CacheService.getScriptCache();
    if (cache.get('cukai_kumpul')) throw new Error('Resit sedang dikumpulkan. Cuba lagi selepas beberapa minit.');
    cache.put('cukai_kumpul', '1', 360);
    try { return cukaiKumpul_(year); } finally { cache.remove('cukai_kumpul'); }
  });
}
function cukaiKumpul_(year) {
  var t0 = Date.now(), r = cukaiRekod_(year), base = cukaiSub_(cukaiFolderAkar_(), 'Cukai ' + year);
  var res = { baharu: 0, jumlah: 0, tiada: 0, luar: 0, gagal: [], more: false, url: base.getUrl() };
  PIN_WHO_.forEach(function (w) {
    var mine = r.list.filter(function (x) { return x.who === w; }), wf = null, folders = {};
    if (!mine.length && !base.getFoldersByName(w).hasNext()) return;
    wf = cukaiSub_(base, w);
    var it = wf.getFolders();
    while (it.hasNext()) { var f0 = it.next(); folders[f0.getName()] = f0; }
    var mahu = {};
    mine.forEach(function (x) {
      var g = CUKAI_GRP_.filter(function (z) { return z.g === cukaiKat_(x.k).g; })[0], fn = cukaiNama_((g.be ? g.be + ' ' : '') + g.n, 80);
      mahu[fn] = mahu[fn] || {};
      if (!x.files.length) { res.tiada++; return; }
      x.files.forEach(function (u) {
        var m = /[-\w]{25,}/.exec(String(u));
        if (!m || !/google\.com/.test(u)) { res.luar++; return; }
        mahu[fn][m[0] + '|' + x.id] = { src: m[0], x: x };
      });
    });
    Object.keys(folders).forEach(function (fn) { if (!mahu[fn]) mahu[fn] = {}; });   // folder yang kini kosong: salinan lama dibuang
    Object.keys(mahu).forEach(function (fn) {
      var want = mahu[fn], keys = Object.keys(want), ada = {}, guna = {};
      if (!keys.length && !folders[fn]) return;
      var dest = folders[fn] || wf.createFolder(fn), fi = dest.getFiles();
      while (fi.hasNext()) { var f = fi.next(); if (CUKAI_FAIL_RE_.test(f.getName())) ada[f.getName().replace(/\.[^.]+$/, '')] = f; }
      keys.forEach(function (k) {
        var x = want[k].x, tag = sha_(k).substring(0, 8);
        var nm = cukaiNama_((x.date || String(year)) + ' ' + x.note, 70) + ' RM' + x.amt.toFixed(2) + ' #' + tag;
        res.jumlah++;
        guna[nm] = true;
        if (ada[nm]) return;
        if (Date.now() - t0 > CUKAI_MS_) { res.more = true; res.jumlah--; return; }
        try {
          var src = DriveApp.getFileById(want[k].src), ext = (/\.([a-z0-9]{2,5})$/i.exec(src.getName()) || [])[1] || (/pdf/.test(src.getMimeType()) ? 'pdf' : /png/.test(src.getMimeType()) ? 'png' : 'jpg');
          src.makeCopy(nm + '.' + ext, dest);
          res.baharu++;
        } catch (e) { res.jumlah--; res.gagal.push(x.note + (x.date ? ' (' + x.date + ')' : '')); console.error('kumpul cukai', e); }
      });
      if (!res.more) Object.keys(ada).forEach(function (nm) { if (!guna[nm]) { try { ada[nm].setTrashed(true); } catch (e) {} } });
    });
    // Ringkasan PDF: apa yang perlu diisi, dengan senarai resit
    if (mine.length) {
      var nmPdf = 'Ringkasan cukai ' + year + ' - ' + w + '.pdf', old = wf.getFilesByName(nmPdf);
      try {
        var blob = Utilities.newBlob(cukaiHtml_(year, w, mine), 'text/html', 'ringkasan.html').getAs('application/pdf').setName(nmPdf);
        while (old.hasNext()) old.next().setTrashed(true);
        wf.createFile(blob);
      } catch (e) { res.gagal.push(nmPdf); console.error('pdf cukai', e); }
    }
  });
  res.at = fmt_(new Date(), 'dd/MM/yyyy HH:mm');
  PropertiesService.getScriptProperties().setProperty('CUKAI_KUMPUL_' + year, JSON.stringify({ url: res.url, at: res.at, n: res.jumlah }));
  res.success = true;
  return res;
}
function cukaiHtml_(year, who, mine) {
  var e = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var rm = function (n) { return Number(n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  var kira = cukaiKira_(mine.map(function (x) { return { k: x.k, amt: x.amt }; }), year), h = '';
  h += '<html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;font-size:11px}h1{font-size:18px}h2{font-size:14px;margin-top:22px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:5px;text-align:left;vertical-align:top}.r{text-align:right;white-space:nowrap}</style></head><body>';
  h += '<h1>Ringkasan cukai ' + year + ': ' + e(who) + '</h1><p>Dijana oleh Hub Rumah pada ' + todayKey_() + '. Had Tahun Taksiran ' + CUKAI_TT_ + '. Ruang ialah rujukan Borang BE 2025. Semak dengan e-Filing HASiL sebelum menghantar.</p>';
  h += '<h2>Jumlah untuk diisi</h2><table><tr><th>Ruang</th><th>Perkara</th><th class="r">Dibelanjakan (RM)</th><th class="r">Had (RM)</th><th class="r">Isi (RM)</th></tr>';
  kira.forEach(function (k) {
    if (!(k.spent > 0)) return;
    var g = CUKAI_GRP_.filter(function (z) { return z.g === k.g; })[0];
    h += '<tr><td>' + e(g.be || 'Baharu') + '</td><td>' + e(g.n) + '</td><td class="r">' + rm(k.spent) + '</td><td class="r">' + (g.cap == null ? '-' : rm(g.cap)) + '</td><td class="r"><b>' + rm(k.isi) + '</b></td></tr>';
  });
  h += '</table><h2>Senarai resit</h2><table><tr><th>Tarikh</th><th>Catatan</th><th>Jenis</th><th class="r">Jumlah (RM)</th><th>Resit</th></tr>';
  mine.forEach(function (x) { h += '<tr><td>' + e(x.date || 'Penyata') + '</td><td>' + e(x.note) + '</td><td>' + e(cukaiKat_(x.k).n) + '</td><td class="r">' + rm(x.amt) + '</td><td>' + (x.files.length ? 'Ada' : 'TIADA') + '</td></tr>'; });
  return h + '</table><p>Simpan resit dan dokumen sokongan selama 7 tahun.</p></body></html>';
}

// ==========================================
// LAPORAN SETAHUN
// ==========================================
// Tahun kalendar. Tahun semasa dibandingkan dengan tempoh yang sama (1 Jan hingga tarikh hari ini) tahun lepas.
function kiraTahun_(txns, year, today) {
  var amt = function (t) { return Number(t.amount) || 0; }, ys = String(year), yl = String(year - 1);
  var semasa = today.substring(0, 4) === ys, had = semasa ? today.substring(5) : '12-31';
  var bulan = [], cat = {}, prev = {}, tot = { income: 0, expense: 0 }, lalu = { income: 0, expense: 0 }, top = [], tahun = {}, pertama = '';
  for (var i = 1; i <= 12; i++) { var m = ('0' + i).slice(-2); bulan.push({ start: ys + '-' + m + '-01', end: ys + '-' + m + '-' + ('0' + new Date(year, i, 0).getDate()).slice(-2), income: 0, expense: 0 }); }
  txns.forEach(function (t) {
    var d = String(t.date), y = d.substring(0, 4), ty = txType_(t), k = ty === 'Pendapatan' ? 'income' : ty === 'Perbelanjaan' ? 'expense' : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !k) return;
    tahun[y] = 1;
    if (y === ys) {
      if (d.substring(5) > had) return;
      bulan[Number(d.substring(5, 7)) - 1][k] += amt(t); tot[k] += amt(t);
      if (k === 'expense') { var c = t.category || 'Lain-lain'; cat[c] = (cat[c] || 0) + amt(t); top.push(t); }
    } else if (y === yl) {
      if (!pertama || d < pertama) pertama = d;
      if (d.substring(5) > had) return;
      lalu[k] += amt(t);
      if (k === 'expense') { var c2 = t.category || 'Lain-lain'; prev[c2] = (prev[c2] || 0) + amt(t); }
    }
  });
  Object.keys(prev).forEach(function (c) { if (!(c in cat)) cat[c] = 0; });
  bulan.forEach(function (b) { b.income = r2_(b.income); b.expense = r2_(b.expense); });
  var aktif = bulan.filter(function (b) { return b.income || b.expense; }).length;
  return {
    year: year, semasa: semasa, hingga: ys + '-' + had, bulan: semasa ? bulan.slice(0, Number(today.substring(5, 7))) : bulan, income: r2_(tot.income), expense: r2_(tot.expense),
    // lalu.mula: tarikh rekod pertama tahun lepas, supaya app boleh memberi amaran jika tahun lepas tidak lengkap
    lalu: lalu.income || lalu.expense ? { income: r2_(lalu.income), expense: r2_(lalu.expense), mula: pertama } : null, purata: aktif ? r2_(tot.expense / aktif) : 0, aktif: aktif,
    cats: Object.keys(cat).map(function (c) { return { name: c, amount: r2_(cat[c]), prev: r2_(prev[c] || 0) }; }).sort(function (a, b) { return b.amount - a.amount || b.prev - a.prev; }),
    top: top.sort(function (a, b) { return amt(b) - amt(a); }).slice(0, 10).map(function (t) { return { date: t.date, note: t.note || t.category, category: t.category, amount: amt(t), who: t.who || '' }; }),
    years: Object.keys(tahun).map(Number).sort(function (a, b) { return b - a; })
  };
}
function laporanTahun(year) {
  return api_(function () {
    var today = todayKey_(), r = kiraTahun_(modRows_('belanja'), cukaiTahun_(year), today), now = Number(today.substring(0, 4));
    r.years = r.years.filter(function (y) { return y <= now; });
    if (r.years.indexOf(now) < 0) r.years.unshift(now);
    r.success = true;
    return r;
  });
}

// ==========================================
// PINDAH "PERKARA INGIN DIBUAT" DARI WISHLIST KE TUGASAN
// ==========================================
function countWishlistTasks() {
  return api_(function () {
    var n = readRows_(SHEETS_.wishlist).filter(function (r) { return String(r[3]) === 'Tugasan'; }).length;
    return { success: true, count: n };
  });
}

function migrateWishlistTasks() {
  return write_(function () {
    var cfg = SHEETS_.wishlist, sh = getSheet_(cfg), last = sh.getLastRow();
    if (last < 2) return { success: true, moved: 0 };
    var zone = ssTz_();
    var rows = sh.getRange(2, 1, last - 1, cfg.headers.length).getValues(), del = [], moved = 0;
    rows.forEach(function (r, i) {
      if (String(r[0]).trim() === '' || String(r[3]) !== 'Tugasan') return;
      var cat = String(r[2]), done = String(r[6]) === 'completed';
      var notes = [];
      if (cat === 'Anak') notes.push('Untuk anak');
      if (r[9]) notes.push(String(r[9]));
      var link = String(r[4] || '');
      modInsert_('tugasan', {
        title: String(r[1]), owner: cat === 'Suami' || cat === 'Isteri' ? cat : 'Bersama', repeat: 'Sekali', due: '',
        status: done ? 'completed' : 'pending', lastDone: done ? normDate_(r[7], zone) : '',
        note: notes.join(' - ').substring(0, 300), category: 'Projek / ingin dibuat', link: /^https?:\/\//i.test(link) ? link : ''
      });
      del.push(i + 2);
      moved++;
    });
    del.reverse().forEach(function (row) { sh.deleteRow(row); });
    return { success: true, moved: moved };
  });
}


// ==========================================
// KENDERAAN: CIPTA SENARAI DARI REKOD PENYELENGGARAAN LAMA
// ==========================================
function migrateVehicles() {
  return write_(function () {
    var cars = modRows_('kereta'), recs = modRows_('kenderaan'), byName = {}, created = 0, linked = 0;
    cars.forEach(function (c) { byName[String(c.name).toLowerCase()] = c.id; if (c.plate) byName[(c.name + ' ' + c.plate).toLowerCase()] = c.id; });
    var sh = getSheet_(modCfg_('kenderaan'));
    recs.forEach(function (r) {
      if (r.vehicleId) return;
      var key = String(r.vehicle || '').trim();
      if (!key) return;
      var id = byName[key.toLowerCase()];
      if (!id) {
        // "Myvi WXX 1234" -> nama "Myvi", plat "WXX 1234"
        var m = key.match(/^(.*?)\s+([A-Z]{1,3}\s?\d{1,4}\s?[A-Z]?)$/i);
        id = modInsert_('kereta', { name: m ? m[1] : key, plate: m ? m[2].toUpperCase() : '', type: 'Kereta', owner: 'Bersama' });
        byName[key.toLowerCase()] = id;
        created++;
      }
      var row = findRow_(sh, r.id);
      if (row) { r.vehicleId = id; modWriteObj_('kenderaan', row, r); linked++; }
    });
    return { success: true, created: created, linked: linked };
  });
}

// Padam kenderaan: hanya jika tiada rekod penyelenggaraan (elak rekod tergantung)
function deleteVehicle(id) {
  return write_(function () {
    var n = modRows_('kenderaan').filter(function (r) { return r.vehicleId === String(id); }).length;
    if (n) throw new Error('Kenderaan ini masih ada ' + n + ' rekod penyelenggaraan. Padam rekod tersebut dahulu.');
    return buangRekod_(modCfg_('kereta'), id);
  });
}


// ==========================================
// SANDARAN MINGGUAN SPREADSHEET
// ==========================================
// Salinan penuh Spreadsheet disimpan dalam folder Drive "Hub Rumah Tangga - Sandaran".
// 14 salinan harian terbaharu dan 8 salinan mingguan disimpan; yang lain dibuang ke Sampah (boleh dipulihkan 30 hari).
// Pemulihan: buka salinan, kemudian tukar SPREADSHEET_ID dalam Script Properties kepada ID salinan tersebut.

var BACKUP_KEEP_ = 14;        // salinan harian terbaharu
var BACKUP_KEEP_WK_ = 8;     // selepas itu, satu salinan bagi setiap minggu
var BACKUP_PREFIX_ = 'Sandaran Hub ';

function backupFolder_() {
  var id = prop_('BACKUP_FOLDER_ID'), folder = null;
  if (id) { try { folder = DriveApp.getFolderById(id); if (folder.isTrashed()) folder = null; } catch (e) { folder = null; } }
  if (!folder) {
    folder = DriveApp.createFolder('Hub Rumah Tangga - Sandaran');
    PropertiesService.getScriptProperties().setProperty('BACKUP_FOLDER_ID', folder.getId());
  }
  return folder;
}

// Senarai salinan sandaran, terbaharu dahulu
function backupFiles_(folder) {
  var out = [], it = folder.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (f.getName().indexOf(BACKUP_PREFIX_) === 0 && !f.isTrashed()) out.push(f);
  }
  out.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  return out;
}

// files: terbaharu dahulu. Simpan 'keep' terbaharu + satu (terbaharu) bagi setiap minggu; pulangkan senarai yang perlu dibuang.
function pruneList_(files, keep, weeks) {
  var seen = {}, n = 0;
  return files.slice(keep).filter(function (f) {
    var w = Math.floor(f.getDateCreated().getTime() / 604800000);
    if (seen[w] || n >= weeks) return true;
    seen[w] = true; n++;
    return false;
  });
}

function runBackup_() {
  var folder = backupFolder_();
  var src = DriveApp.getFileById(getSS_().getId());
  var copy = src.makeCopy(BACKUP_PREFIX_ + fmt_(new Date(), 'yyyy-MM-dd HHmm'), folder);
  var removed = 0;
  pruneList_(backupFiles_(folder), BACKUP_KEEP_, BACKUP_KEEP_WK_).forEach(function (f) { try { f.setTrashed(true); removed++; } catch (e) {} });
  PropertiesService.getScriptProperties().setProperty('LAST_BACKUP', fmt_(new Date(), "yyyy-MM-dd'T'HH:mm"));
  return { name: copy.getName(), url: copy.getUrl(), removed: removed };
}

// ---------- Salinan gambar, resit dan dokumen ----------
// Fail baharu disalin ke "Hub Rumah Tangga - Sandaran/Fail/<bahagian>". Fail yang sudah disalin tidak disalin semula
// dan salinan tidak dibuang automatik. ID fail asal disimpan dalam keterangan (description) salinan.
// BACKUP_FILES = { d: ID folder Fail, m: { folder: masa fail terakhir disalin }, g: { ID fail gagal: bilangan cubaan }, n, more, at }
var BACKUP_DIRS_ = [['RECEIPT_FOLDER_ID', 'Resit'], ['DOCS_FOLDER_ID', 'Dokumen Penting'], ['KS_FOLDER_ID', 'Kesihatan'], ['KERETA_FOLDER_ID', 'Kenderaan'],
  ['RM_FOLDER_ID', 'Selenggara'], ['RUMAH_FOLDER_ID', 'Diari Rumah'], ['TAKWIM_FOLDER_ID', 'Takwim'], ['RESEPI_FOLDER_ID', 'Resepi'], ['WISH_FOLDER_ID', 'Wishlist']];
var BACKUP_FILES_MS_ = 210000;   // had masa setiap malam (had Apps Script ialah 6 minit); bakinya disambung malam berikutnya

function backupState_() { try { return JSON.parse(prop_('BACKUP_FILES') || '{}') || {}; } catch (e) { return {}; } }

function backupFail_() {
  var t0 = Date.now(), P = PropertiesService.getScriptProperties(), st = backupState_(), root = null, n = 0, more = false;
  if (st.d) { try { root = DriveApp.getFolderById(st.d); if (root.isTrashed()) root = null; } catch (e) { root = null; } }
  if (!root) { root = backupFolder_().createFolder('Fail'); st = { d: root.getId() }; }
  st.m = st.m || {}; st.g = st.g || {};
  var simpan = function () { P.setProperty('BACKUP_FILES', JSON.stringify(st)); };
  var salin = function (f, dest) {
    var id = f.getId();
    try { f.makeCopy(f.getName(), dest).setDescription('Salinan sandaran. ID asal: ' + id); delete st.g[id]; n++; }
    catch (e) { st.g[id] = (st.g[id] || 0) + 1; console.error('salin fail', id, e); }
  };
  simpan();
  BACKUP_DIRS_.forEach(function (d) {
    if (more) return;
    var id = prop_(d[0]), src = null, mark = st.m[d[0]] || 0, list = [], dest = null;
    if (!id) return;
    try { src = DriveApp.getFolderById(id); if (src.isTrashed()) return; } catch (e) { return; }
    var it = mark ? src.searchFiles('modifiedDate >= "' + new Date(mark).toISOString().substring(0, 19) + '"') : src.getFiles();
    while (it.hasNext()) { var f = it.next(), t = f.getLastUpdated().getTime(); if (t > mark && !f.isTrashed()) list.push({ f: f, t: t }); }
    if (!list.length) return;
    list.sort(function (a, b) { return a.t - b.t; });
    var sub = root.getFoldersByName(d[1]);
    dest = sub.hasNext() ? sub.next() : root.createFolder(d[1]);
    for (var i = 0; i < list.length; i++) {
      if (Date.now() - t0 > BACKUP_FILES_MS_) { more = true; return; }
      salin(list[i].f, dest);
      // tanda hanya apabila semua fail pada masa yang sama sudah disalin
      if (i + 1 === list.length || list[i + 1].t > list[i].t) { st.m[d[0]] = list[i].t; simpan(); }
    }
  });
  // Cuba semula fail yang gagal pada malam sebelumnya (sehingga 5 kali)
  if (!more) Object.keys(st.g).forEach(function (id) {
    if (st.g[id] >= 5 || Date.now() - t0 > BACKUP_FILES_MS_) return;
    try { var f = DriveApp.getFileById(id); if (f.isTrashed()) delete st.g[id]; else salin(f, root); } catch (e) { delete st.g[id]; }
  });
  st.n = (st.n || 0) + n; st.more = more; st.at = fmt_(new Date(), "yyyy-MM-dd'T'HH:mm");
  simpan();
  return { copied: n, more: more, failed: Object.keys(st.g).length };
}

// ---------- Salinan di luar akaun Google ini (pilihan) ----------
// BACKUP_EMAIL: alamat yang dipilih dalam app. Seminggu sekali data dihantar sebagai fail Excel.
function backupEmel_() {
  var to = prop_('BACKUP_EMAIL'), at = prop_('BACKUP_EMAIL_AT'), today = todayKey_();
  if (!to || (at && diffDays_(at, today) < 7)) return false;
  var blob = xlsxBlob_();
  if (blob.getBytes().length > 20 * 1024 * 1024) throw new Error('Fail data melebihi 20 MB dan tidak dapat dihantar melalui e-mel.');
  MailApp.sendEmail({ to: to, subject: 'Hub Rumah: salinan data ' + today, body: 'Salinan mingguan data Hub Rumah (Excel) dilampirkan. Simpan e-mel ini. Gambar dan dokumen tidak disertakan.\n\nUntuk berhenti: app > Lagi > Sistem & sandaran.', attachments: [blob] });
  PropertiesService.getScriptProperties().setProperty('BACKUP_EMAIL_AT', today);
  return true;
}

function setBackupEmail(email) {
  return api_(function () {
    var P = PropertiesService.getScriptProperties(), own = ownerEmail_(), old = prop_('BACKUP_EMAIL');
    email = str_(email, 120).toLowerCase();
    if (email && !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) throw new Error('Alamat e-mel tidak sah.');
    if (email && email === String(own || '').toLowerCase()) throw new Error('Guna alamat e-mel lain. Alamat ini ialah akaun Google yang sama dengan data asal.');
    if (email === old) return { success: true, backup: backupStatus_() };
    if (email) P.setProperty('BACKUP_EMAIL', email); else P.deleteProperty('BACKUP_EMAIL');
    P.deleteProperty('BACKUP_EMAIL_AT');
    try { MailApp.sendEmail(own, 'Hub Rumah: alamat salinan data ditukar', 'Alamat salinan data mingguan ' + (email ? 'ditetapkan kepada ' + email : 'dibuang') + ' oleh ' + CURRENT_WHO_ + '.\n\nJika bukan anda berdua, tukar PIN dan semak app > Lagi > Sistem & sandaran.'); } catch (e) { console.error('emel', e); }
    return { success: true, backup: backupStatus_() };
  });
}

// Dijalankan oleh pencetus setiap malam (nama lama dikekalkan supaya pencetus sedia ada terus berfungsi).
// Jika mana-mana bahagian gagal, pemilik dimaklumkan melalui e-mel.
function weeklyBackup(e) {
  if (!fromTriggerOrEditor_(e)) return;
  var errs = [];
  var cuba = function (nama, fn) { try { fn(); } catch (x) { errs.push(nama + ': ' + tapisRahsia_(x && x.message || x)); } };
  cuba('Jadual harian', backupHarian_);
  cuba('Data', function () { withLock_(60000, runBackup_); });
  cuba('Salinan luar akaun', backupEmel_);
  cuba('Gambar dan dokumen', backupFail_);   // di luar kunci: app boleh digunakan semasa fail disalin
  if (errs.length) {
    try { MailApp.sendEmail(ownerEmail_(), 'Hub Rumah: sandaran GAGAL', 'Bahagian ini gagal:\n' + errs.join('\n') + '\n\nBuka app > Lagi > Sistem & sandaran > Sandar sekarang.'); } catch (e2) {}
  }
}

// Sekali sahaja: tukar pencetus mingguan lama kepada harian
function backupHarian_() {
  if (prop_('BACKUP_DAILY')) return;
  withLock_(5000, function () {
    if (!PropertiesService.getScriptProperties().getProperty('BACKUP_DAILY') && backupTriggerActive_()) setBackupSchedule_(true);
  }, true);
}

function backupTriggerActive_() {
  try { return ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'weeklyBackup'; }); }
  catch (e) { return null; }
}

function backupStatus_() {
  var folder = null, files = [];
  try { folder = backupFolder_(); files = backupFiles_(folder); } catch (e) {}
  var last = prop_('LAST_BACKUP');
  if (!last && files.length) last = fmt_(files[0].getDateCreated(), "yyyy-MM-dd'T'HH:mm");
  var bf = backupState_();
  return { files: { n: bf.n || 0, more: !!bf.more, at: bf.at || '', failed: Object.keys(bf.g || {}).length }, mailTo: prop_('BACKUP_EMAIL') || '', mailAt: prop_('BACKUP_EMAIL_AT') || '',
           on: backupTriggerActive_(), last: last, count: files.length, keep: BACKUP_KEEP_,
           folderUrl: folder ? folder.getUrl() : '', lastUrl: files.length ? files[0].getUrl() : '' };
}

function getBackupStatus() { return api_(function () { try { backupHarian_(); } catch (e) { console.error('sandaran harian', e); } return { success: true, backup: backupStatus_() }; }); }

// Q4: senarai sandaran, pulihkan (selamat & boleh dibatalkan), muat turun Excel
function backupList() {
  return api_(function () {
    var files = backupFiles_(backupFolder_());
    return { success: true, current: getSS_().getName(), list: files.map(function (f) {
      return { id: f.getId(), name: f.getName(), date: fmt_(f.getDateCreated(), 'dd/MM/yyyy HH:mm'), size: Math.round(f.getSize() / 1024), url: f.getUrl() };
    }) };
  });
}
function backupRestore(id) {
  return write_(function () {
    var folder = backupFolder_(), pick = backupFiles_(folder).filter(function (f) { return f.getId() === id; })[0];
    if (!pick) throw new Error('Sandaran tidak dijumpai.');
    // 1. Sandar data semasa dahulu (supaya pemulihan boleh dibatalkan)
    var cur = DriveApp.getFileById(getSS_().getId());
    var safe = cur.makeCopy(BACKUP_PREFIX_ + fmt_(new Date(), 'yyyy-MM-dd HHmm') + ' (sebelum pulih)', folder);
    // 2. Salin sandaran pilihan sebagai fail data baharu (fail sandaran asal tidak disentuh, tidak akan dibuang oleh pemangkasan)
    var parents = cur.getParents(), dest = parents.hasNext() ? parents.next() : DriveApp.getRootFolder();
    var live = pick.makeCopy('Hub Rumah Tangga (dipulihkan ' + fmt_(new Date(), 'dd/MM/yyyy HHmm') + ')', dest);
    var P = PropertiesService.getScriptProperties();
    P.setProperty('SPREADSHEET_ID_SEBELUM', cur.getId());
    P.setProperty('SPREADSHEET_ID', live.getId());
    SS_CACHE_ = null; SHEET_CACHE_ = {}; ROWS_CACHE_ = {};
    return { success: true, from: pick.getName(), safe: safe.getName(), live: live.getName(), url: live.getUrl() };
  });
}
function xlsxBlob_() {
  var r = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + getSS_().getId() + '/export?format=xlsx', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Eksport gagal (' + r.getResponseCode() + ').');
  return r.getBlob().setName('Hub Rumah Tangga ' + todayKey_() + '.xlsx');
}
function exportExcel() {
  return api_(function () {
    var bytes = xlsxBlob_().getBytes();
    if (bytes.length > 25 * 1024 * 1024) throw new Error('Fail terlalu besar untuk dimuat turun melalui app. Buka Spreadsheet dan pilih Fail › Muat turun.');
    return { success: true, name: 'Hub Rumah Tangga ' + todayKey_() + '.xlsx', b64: Utilities.base64Encode(bytes) };
  });
}

function backupNow() {
  return write_(function () {
    var r = runBackup_();
    return { success: true, result: r, backup: backupStatus_() };
  });
}

// Hidup/mati pencetus harian (sekitar 3 pagi)
function setBackupSchedule_(on) {
  try {
    ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'weeklyBackup') ScriptApp.deleteTrigger(t); });
    if (on) ScriptApp.newTrigger('weeklyBackup').timeBased().everyDays(1).atHour(3).create();
    PropertiesService.getScriptProperties().setProperty('BACKUP_DAILY', '1');
  } catch (e) {
    throw new Error('Tidak dapat mengubah pencetus: ' + e.message + '. Jalankan setupWeeklyBackup sekali dari editor.');
  }
}

function setBackupSchedule(on) {
  return api_(function () {
    setBackupSchedule_(!!on);
    return { success: true, backup: backupStatus_() };
  });
}

// Pilihan: jalankan dari editor untuk menghidupkan sandaran harian & buat sandaran pertama
function setupWeeklyBackup() {
  if (!fromTriggerOrEditor_()) return { success: false, message: 'Hanya dari editor.' };
  setBackupSchedule_(true);
  runBackup_();
}

// ==========================================
// SEMAK SISTEM (jalankan di URL /dev sebelum deploy versi baharu)
// ==========================================
function semakSistem(versiUi) {
  return api_(function () {
    var checks = [];
    function add(ok, label, detail) { checks.push({ ok: ok, label: label, detail: detail || '' }); }   // ok: true | false | 'warn'

    // 1. Semua fail versi sama (elak satu fail tertinggal semasa tampal)
    var vc = typeof VERSI_CODE_ !== 'undefined' ? VERSI_CODE_ : '(tiada)';
    var vm = VERSI_MODUL_, vu = String(versiUi || '(tiada)');
    var same = vc === vm && vm === vu;
    add(same, 'Versi fail', same ? 'Semua fail versi ' + vm :
      'Code.gs ' + vc + ', Modul.gs ' + vm + ', Index.html ' + vu + '. Tampal semula fail yang berbeza, kemudian deploy versi baharu.');

    // 1b. PIN
    PIN_WHO_.forEach(function (w) {
      add(pinConfigured_(w) && !pinTemp_(w) ? true : 'warn', 'PIN ' + w, pinTemp_(w) ? 'Masih PIN lalai. ' + w + ' perlu log masuk dan mencipta PIN sendiri.' : pinConfigured_(w) ? 'Ditetapkan' : 'Belum. Tetapkan PIN_' + w.toUpperCase() + ' dalam Script Properties.');
    });

    // 2. Spreadsheet
    try { add(true, 'Spreadsheet', getSS_().getName()); }
    catch (e) { add(false, 'Spreadsheet', e.message); }

    // 3. Kebenaran (scope) lengkap
    try {
      var st = ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL).getAuthorizationStatus();
      var need = st === ScriptApp.AuthorizationStatus.REQUIRED;
      add(!need, 'Kebenaran', need ? 'Kebenaran baharu diperlukan. Di editor, jalankan setupDailyReminder dan klik Allow (tandakan Select all).' : 'Lengkap');
    } catch (e) { add('warn', 'Kebenaran', 'Tidak dapat disemak: ' + e.message); }

    // 4. Drive API (untuk OCR resit & poster)
    add(typeof Drive !== 'undefined', 'Drive API', typeof Drive !== 'undefined' ? 'Aktif' : 'Tiada. Services (+) > Drive API (v3). Imbas resit & OCR tidak akan berfungsi.');

    // 5. Pencetus
    var rs = remSettings_(), ta = triggerActive_();
    if (rs.emailOn || rs.tgOn) add(ta === true, 'Ringkasan harian', ta ? 'Aktif, jam ' + rs.hour + ':00' : 'Pencetus tiada. Lagi > Peringatan harian > tukar suis sekali.');
    else add('warn', 'Ringkasan harian', 'Semua saluran dimatikan');
    var bs = backupStatus_();
    add(bs.on === true ? true : 'warn', 'Sandaran harian', bs.on ? 'Aktif (setiap hari, 3 pagi)' : 'Tidak aktif. Hidupkan di bawah.');

    // 6. Umur sandaran terakhir
    if (!bs.last) add('warn', 'Sandaran terakhir', 'Belum pernah. Tekan "Sandar sekarang".');
    else {
      var age = diffDays_(bs.last.substring(0, 10), todayKey_());
      add(age <= 2 ? true : 'warn', 'Sandaran terakhir', bs.last.replace('T', ' ') + ' (' + age + ' hari lalu), ' + bs.count + ' salinan');
    }

    if (bs.files.failed) add('warn', 'Salinan gambar dan dokumen', bs.files.failed + ' fail tidak dapat disalin.');
    add(bs.mailTo ? true : 'warn', 'Salinan luar akaun', bs.mailTo ? 'Setiap minggu ke ' + bs.mailTo : 'Belum ditetapkan. Isi alamat e-mel di bawah.');

    // 7. Zon masa
    var tw = tzWarnings_();
    add(tw.length ? 'warn' : true, 'Zon masa', tw.length ? tw.join(' ') : tz_());

    // 8. Kalendar isteri
    if (prop_('ISTERI_CALENDAR_ID')) add(!!getIsteriCal_(), 'Kalendar isteri', getIsteriCal_() ? 'Boleh dibaca' : 'Tidak dapat diakses. Pastikan kalendar dikongsi dengan akaun anda.');

    // 8b. Kewangan
    try {
      var pd = payDates_(), lp = pd.length ? pd[pd.length - 1] : '';
      add(lp && lp > todayKey_() ? (diffDays_(todayKey_(), lp) < 60 ? 'warn' : true) : 'warn', 'Jadual gaji',
        lp ? 'Sehingga ' + lp + (diffDays_(todayKey_(), lp) < 60 ? '. Masukkan tarikh gaji tahun hadapan.' : '') : 'Kosong. Buka Bajet sekali untuk mengisi jadual.');
      var sg = modRows_('sumberGaji').filter(function (g) { return g.active !== 'Tidak'; });
      add(sg.length ? true : 'warn', 'Sumber pendapatan', sg.length ? sg.length + ' aktif' : 'Belum ditetapkan. Bajet > Urus > Sumber pendapatan.');
    } catch (eK) { add('warn', 'Bajet', eK.message); }

    // 9. Kuota e-mel hari ini
    try { var q = MailApp.getRemainingDailyQuota(); add(q > 5 ? true : 'warn', 'Kuota e-mel', q + ' e-mel lagi hari ini'); } catch (e) {}

    var bad = checks.filter(function (c) { return c.ok === false; }).length, warn = checks.filter(function (c) { return c.ok === 'warn'; }).length;
    return { success: true, checks: checks, bad: bad, warn: warn, version: vm };
  });
}

// ==========================================
// KEWANGAN: AKAUN & TRANSAKSI (gaya Money Lover)
// ==========================================
// Tempoh bajet = dari tarikh gaji (Jadual_Gaji) hingga sehari sebelum gaji seterusnya.
// Baki akaun = baki pembukaan + pendapatan - perbelanjaan +/- pindahan sejak tarikh pembukaan.
// Lajur "Poket" dalam sheet dikekalkan untuk susunan lajur tetapi tidak lagi digunakan.

var POCKETS_ = ['Bersama', 'Suami', 'Isteri'];

var DEFAULT_CATS_ = [
  ['Dapur', '🛒', 'Perbelanjaan', 'Tidak'], ['Makan Luar', '🍜', 'Perbelanjaan', 'Tidak'], ['Anak', '🧸', 'Perbelanjaan', 'Tidak'],
  ['Kenderaan', '🚗', 'Perbelanjaan', 'Tidak'], ['Minyak & Tol', '⛽', 'Perbelanjaan', 'Tidak'], ['Rumah', '🏠', 'Perbelanjaan', 'Tidak'],
  ['Kesihatan', '💊', 'Perbelanjaan', 'Tidak'], ['Pendidikan', '📚', 'Perbelanjaan', 'Tidak'], ['Pakaian', '👕', 'Perbelanjaan', 'Tidak'],
  ['Penjagaan Diri', '💇', 'Perbelanjaan', 'Tidak'], ['Hiburan', '🎬', 'Perbelanjaan', 'Tidak'], ['Langganan', '📺', 'Perbelanjaan', 'Tidak'],
  ['Sedekah & Zakat', '🤲', 'Perbelanjaan', 'Tidak'], ['Hadiah', '🎁', 'Perbelanjaan', 'Tidak'], ['Lain-lain', '📦', 'Perbelanjaan', 'Tidak'],
  ['Bil', '🧾', 'Perbelanjaan', 'Ya'], ['Ansuran & Hutang', '💳', 'Perbelanjaan', 'Ya'], ['Simpanan', '🏦', 'Perbelanjaan', 'Ya'],
  ['Gaji', '💼', 'Pendapatan', 'Tidak'], ['Elaun & Bonus', '💵', 'Pendapatan', 'Tidak'], ['Pendapatan Lain', '💰', 'Pendapatan', 'Tidak']
];

// Jadual gaji penjawat awam (JANM). 2027: SPANM Bil. 5/2026 - SILA SEMAK dengan pekeliling rasmi.
var PAY_SEED_ = [
  ['2026-11-25', 'SPANM Bil. 5/2025'], ['2026-12-21', 'SPANM Bil. 5/2025'],
  ['2027-01-25', 'SPANM Bil. 5/2026'], ['2027-02-25', 'SPANM Bil. 5/2026'], ['2027-03-25', 'SPANM Bil. 5/2026'],
  ['2027-04-22', 'SPANM Bil. 5/2026'], ['2027-05-12', 'SPANM Bil. 5/2026'], ['2027-06-17', 'SPANM Bil. 5/2026'],
  ['2027-07-21', 'SPANM Bil. 5/2026'], ['2027-08-25', 'SPANM Bil. 5/2026'], ['2027-09-23', 'SPANM Bil. 5/2026'],
  ['2027-10-21', 'SPANM Bil. 5/2026'], ['2027-11-25', 'SPANM Bil. 5/2026'], ['2027-12-20', 'SPANM Bil. 5/2026']
];

function r2_(n) { return Math.round((Number(n) || 0) * 100) / 100; }

// Benih kategori & jadual gaji: sekali sahaja, di dalam kunci (elak baris berganda bila dua peranti dibuka serentak)
function ensureFinanceSeed_() {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('FIN_SEED_V1')) return;
  withLock_(20000, function () {
    if (P.getProperty('FIN_SEED_V1')) return;
    dedupeRows_('kategori', 'name');
    dedupeRows_('jadualGaji', 'date');
    if (!readRows_(modCfg_('kategori')).length) {
      DEFAULT_CATS_.forEach(function (c, i) { modInsert_('kategori', { name: c[0], icon: c[1], kind: c[2], order: i + 1, commit: c[3] }); });
    }
    if (!readRows_(modCfg_('jadualGaji')).length) {
      PAY_SEED_.forEach(function (p) { modInsert_('jadualGaji', { date: p[0], note: p[1] }); });
    }
    P.setProperty('FIN_SEED_V1', dkStamp_());
  });
}

// Buang baris berganda (cth. akibat dua permintaan serentak semasa pemasangan pertama)
function dedupeRows_(key, field) {
  var sh = getSheet_(modCfg_(key)), rows = modRows_(key), seen = {}, del = [];
  rows.forEach(function (r) {
    var k = String(r[field] || '').toLowerCase();
    if (!k) return;
    if (seen[k]) del.push(r.id); else seen[k] = true;
  });
  del.forEach(function (id) { var row = findRow_(sh, id); if (row) sh.deleteRow(row); });
  return del.length;
}

function defaultAccount_(who) {
  var acc = modRows_('akaun').filter(function (a) { return a.owner === who; });
  var d = acc.filter(function (a) { return a.isDefault === 'Ya'; })[0] || acc[0];
  return d ? d.id : '';
}

function payDates_() {
  return modRows_('jadualGaji').map(function (r) { return r.date; }).filter(Boolean).sort();
}

// Tempoh bajet semasa berdasarkan jadual gaji
function budgetPeriod_(today, dates) {
  var start = '', next = '';
  dates.forEach(function (d) { if (d <= today) start = d; else if (!next) next = d; });
  var warn = '';
  if (!start) { start = today.substring(0, 8) + '01'; warn = 'Tiada tarikh gaji sebelum hari ini dalam Jadual Gaji. Tempoh dikira dari 1hb.'; }
  if (!next) { next = addMonths_(start, 1); warn = 'Tarikh gaji seterusnya belum dimasukkan dalam Jadual Gaji. Anggaran: ' + next + '.'; }
  var end = addDays_(next, -1);
  return { start: start, end: end, next: next, daysLeft: Math.max(1, diffDays_(today, end) + 1),
           totalDays: diffDays_(start, end) + 1, warn: warn };
}

// Gaji automatik pada setiap tarikh gaji (tidak berulang; tidak mengisi tarikh sebelum sumber dicipta)
// Gaji direkod di dalam kunci dan disemak semula selepas kunci diperoleh: dua peranti yang dibuka
// serentak pada hari gaji tidak akan merekod gaji yang sama dua kali.
function ensureSalary_(dates, today) {
  var todo = function () {
    var src = modRows_('sumberGaji').filter(function (g) { return g.active !== 'Tidak' && Number(g.amount) > 0; });
    if (!src.length) return [];
    var refs = autoDipadam_(), out = [];
    modRows_('belanja').forEach(function (t) { if (t.ref) refs[t.ref] = true; });
    src.forEach(function (g) {
      var since = g.since || today;
      dates.forEach(function (d) {
        if (d > today || d < since) return;
        var ref = 'GAJI:' + d + ':' + g.id;
        if (!refs[ref]) { refs[ref] = true; out.push({ g: g, d: d, ref: ref }); }
      });
    });
    return out;
  };
  if (!todo().length) return 0;
  return withLock_(15000, function () {
    var list = todo();
    list.forEach(function (x) {
      modInsert_('belanja', { date: x.d, amount: x.g.amount, category: 'Gaji', note: x.g.title, who: x.g.who, type: 'Pendapatan',
                              pocket: x.g.who, account: x.g.account || defaultAccount_(x.g.who), ref: x.ref });
    });
    return list.length;
  }) || 0;
}

// Komitmen yang dikhaskan dalam tempoh ini, ikut poket
// Komitmen tempoh ini. amount = jumlah dikhaskan; paid = sudah dibayar dalam tempoh; left = belum dibayar.
function commitments_(per, txns) {
  txns = txns || modRows_('belanja');
  var out = [], inPer = txns.filter(function (t) { return t.date >= per.start && t.date <= per.end && txType_(t) === 'Perbelanjaan'; });
  var push = function (src, title, amount, paid, extra) {
    amount = r2_(amount); paid = r2_(Math.min(amount, Math.max(0, paid)));
    out.push(Object.assign({ src: src, title: title, amount: amount, paid: paid, left: r2_(amount - paid) }, extra || {}));
  };
  var bills = modRows_('bil'), byTitle = {};
  bills.forEach(function (b) { byTitle[String(b.title).toLowerCase()] = b.id; });
  var billPaid = {};
  inPer.forEach(function (t) {
    var m = /^BIL:([^:]+):/.exec(t.ref || ''), id = m ? m[1] : (!t.ref && t.category === 'Bil' ? byTitle[String(t.note || '').replace(/ \(auto-debit\)$/, '').toLowerCase()] : '');
    if (id) billPaid[id] = (billPaid[id] || 0) + (Number(t.amount) || 0);
  });
  bills.forEach(function (b) {
    var amt = Number(b.amount) || 0;
    if (!amt || b.active === 'Dihentikan') return;
    var v = 0;
    if (b.cycle === 'Tahunan' || /^Setiap/.test(b.cycle)) v = (b.due >= per.start && b.due <= per.end) ? amt : 0;
    else if (b.cycle === 'Mingguan') v = amt * Math.ceil(per.totalDays / 7);
    else v = amt;
    if (v) push('Bil', b.title, v, billPaid[b.id] || 0);
  });
  modRows_('hutang').forEach(function (h) {
    var m = Number(h.monthly) || 0;
    if (!m) return;
    if (h.balance !== '' && Number(h.balance) <= 0) return;
    if (h.endDate && h.endDate < per.start) return;
    var paid = inPer.filter(function (t) { return String(t.ref || '').indexOf('HUTANG:' + h.id + ':') === 0 || (!t.ref && t.category === 'Ansuran & Hutang' && String(t.note || '').toLowerCase() === String(h.title).toLowerCase()); })
      .reduce(function (a, t) { return a + (Number(t.amount) || 0); }, 0);
    push('Hutang', h.title, m, paid);
  });
  tabungState_(per, txns).forEach(function (t) {
    var m = Number(t.monthly) || 0;
    if (!m || t.reached) return;
    push('Simpanan', t.title, m, t.inPeriod);
  });
  try { berulangCommit_(per, txns).forEach(function (x) { push('Berulang', x.title, x.amount, x.paid); }); } catch (eB) { console.error('berulang', eB); }
  return out;
}

function txType_(t) { return t.type || 'Perbelanjaan'; }
function txPocket_(t) { return t.pocket || 'Bersama'; }

// Pengiraan utama (tanpa menulis). Model akaun gaya Money Lover: tiada poket;
// baki setiap akaun, jumlah baki, belanja & pendapatan tempoh gaji, belanja ikut kategori.
function computeBudget_(o) {
  // o: { today, per, txns, accounts, me }
  var inPer = o.txns.filter(function (t) { return t.date >= o.per.start && t.date <= o.per.end; });
  var sum = function (arr) { return r2_(arr.reduce(function (s, t) { return s + (Number(t.amount) || 0); }, 0)); };
  var exp = inPer.filter(function (t) { return txType_(t) === 'Perbelanjaan'; });
  var inc = inPer.filter(function (t) { return txType_(t) === 'Pendapatan'; });

  var accounts = o.accounts.map(function (a) {
    var bal = Number(a.opening) || 0, since = a.openingDate || '';
    o.txns.forEach(function (t) {
      if (since && t.date < since) return;
      var amt = Number(t.amount) || 0, ty = txType_(t);
      if (ty === 'Pindahan') { if (t.account === a.id) bal -= amt; if (t.toAccount === a.id) bal += amt; }
      else if (ty === 'Pelarasan') { if (t.account === a.id) bal += amt; }   // amaun bertanda
      else if (t.account === a.id) bal += ty === 'Pendapatan' ? amt : -amt;
    });
    return { id: a.id, name: a.name, owner: a.owner, kind: a.kind, isDefault: a.isDefault, balance: r2_(bal), lastCheck: a.lastCheck || '' };
  });
  var tot = function (f) { return r2_(accounts.filter(f).reduce(function (s, a) { return s + a.balance; }, 0)); };

  var byCat = {};
  exp.forEach(function (t) { byCat[t.category] = r2_((byCat[t.category] || 0) + (Number(t.amount) || 0)); });
  return {
    accounts: accounts, byCat: byCat,
    totals: {
      // Akaun jenis Simpanan (ASB, Tabung Haji) diasingkan: Baki saya = duit yang boleh dibelanjakan
      mine: tot(function (a) { return a.owner === o.me && a.kind !== 'Simpanan'; }), all: tot(function (a) { return a.kind !== 'Simpanan'; }),
      savingsMine: tot(function (a) { return a.owner === o.me && a.kind === 'Simpanan'; }), savings: tot(function (a) { return a.kind === 'Simpanan'; }),
      expense: sum(exp), income: sum(inc),
      myExpense: sum(exp.filter(function (t) { return t.who === o.me; })),
      today: sum(exp.filter(function (t) { return t.date === o.today; })),
      myToday: sum(exp.filter(function (t) { return t.date === o.today && t.who === o.me; }))
    }
  };
}

// Ringkasan kewangan untuk app (Hari Ini & halaman Bajet)
// ==========================================
// SUNTINGAN SERENTAK
// ==========================================
// App menghantar rec._asal = nilai yang dilihat pengguna semasa borang dibuka. Medan yang tidak disentuh pengguna
// mengikut nilai terkini dalam Sheet, jadi perubahan dari telefon lain tidak hilang. Jika medan yang sama diubah di
// kedua-dua telefon, simpanan ditolak dengan senarai konflik; app bertanya, kemudian menghantar semula dengan _paksa.
var GABUNG_PAPAR_ = ['type', 'account', 'toAccount', 'tax', 'taxAmt', 'vehicleId'];   // medan tersembunyi yang tetap diubah oleh pengguna

function gabungAsal_(key, kini, rec) {
  var asal = rec && rec._asal;
  if (!asal || typeof asal !== 'object' || !kini) return rec;
  var out = Object.assign({}, rec), konflik = [];
  var kemas = function (f, v) { try { return String(cleanField_(f, v)); } catch (e) { return String(v == null ? '' : v); } };
  MODULES_[key].fields.forEach(function (f) {
    if (!(f.k in rec) || !(f.k in asal)) return;
    var a = kemas(f, asal[f.k]), saya = kemas(f, rec[f.k]), n = kemas(f, kini[f.k]);
    if (saya === a) { out[f.k] = kini[f.k]; return; }
    if (n === a || n === saya || rec._paksa) return;
    if (f.hide && GABUNG_PAPAR_.indexOf(f.k) < 0) return;
    var papar = function (v) { return v === '' ? '(kosong)' : /^(account|toAccount|vehicleId)$/.test(f.k) ? '(pilihan lain)' : str_(v, 80); };
    konflik.push({ l: f.l.replace(/ \(.*\)$/, ''), kini: papar(n), saya: papar(saya) });
  });
  delete out._asal; delete out._paksa;
  if (konflik.length) {
    var e = new Error('Rekod ini baru diubah di telefon lain. Buka semula rekod untuk melihat versi terkini.');
    e.konflik = konflik;
    throw e;
  }
  return out;
}

// ==========================================
// TONG SAMPAH (30 HARI)
// ==========================================
// Setiap baris yang dipadam oleh pengguna disalin ke sini dahulu. Semua baris yang dipadam oleh satu tindakan berkongsi
// satu Kumpulan (cth. rawatan dan belanjanya) dan dipulihkan bersama. Baris lebih 30 hari dibuang semasa padaman baharu.
var SAMPAH_CFG_ = { name: 'Tong_Sampah', headers: ['ID', 'Kumpulan', 'Helaian', 'ID_Rekod', 'Tajuk', 'Dipadam_Pada', 'Oleh', 'Data1', 'Data2', 'Data3'], numeric: [], dateCols: [], prefix: 'sp_' };
var SAMPAH_HARI_ = 30, SAMPAH_SEL_ = 40000;
var SAMPAH_KUMP_ = '';   // ditetapkan semula bagi setiap permintaan (rpcCall)

function sampahModul_(nama) {
  var k = Object.keys(MODULES_).filter(function (x) { return MODULES_[x].sheet === nama; })[0];
  return k ? { key: k, cfg: modCfg_(k), label: MODULES_[k].title } : nama === RD_CFG_.name ? { key: '', cfg: RD_CFG_, label: 'Diari Rumah' } : null;
}

// Padam satu baris, dengan salinan dalam Tong Sampah
function buangRekod_(cfg, id) {
  var sh = getSheet_(cfg), row = findRow_(sh, id);
  if (!row) return { success: true };
  var zone = ssTz_();
  var vals = sh.getRange(row, 1, 1, cfg.headers.length).getValues()[0].map(function (v) { return v instanceof Date ? normDate_(v, zone) : v; });
  var js = JSON.stringify(vals), m = sampahModul_(cfg.name), tajuk = String(vals[1] || '');
  if (m && m.key) { try { tajuk = MODULES_[m.key].titleOf(modFindObj_(m.key, id)); } catch (e) {} }
  if (!SAMPAH_KUMP_) SAMPAH_KUMP_ = newId_('k');
  if (js.length > SAMPAH_SEL_ * 3) throw new Error('Rekod terlalu besar untuk dipadam melalui app.');
  sampahKemas_();
  appendRow_(SAMPAH_CFG_, [newId_('sp_'), SAMPAH_KUMP_, cfg.name, String(id), str_(tajuk, 150), fmt_(new Date(), 'yyyy-MM-dd HH:mm'), CURRENT_WHO_ || '',
    js.substring(0, SAMPAH_SEL_), js.substring(SAMPAH_SEL_, SAMPAH_SEL_ * 2), js.substring(SAMPAH_SEL_ * 2)]);
  sh.deleteRow(row);
  return { success: true, sampah: SAMPAH_KUMP_ };
}
// Baris disusun ikut masa, jadi yang lama sentiasa di atas
function sampahKemas_() {
  var had = addDays_(todayKey_(), -SAMPAH_HARI_), n = 0, rows = readRows_(SAMPAH_CFG_);
  while (n < rows.length && String(rows[n][5]).substring(0, 10) < had) n++;
  if (n) getSheet_(SAMPAH_CFG_).deleteRows(2, n);
}
function sampahSenarai() {
  return api_(function () {
    var had = addDays_(todayKey_(), -SAMPAH_HARI_), by = {}, out = [];
    readRows_(SAMPAH_CFG_).forEach(function (r) {
      var tarikh = String(r[5]).substring(0, 10), m = sampahModul_(String(r[2]));
      if (tarikh < had || !m) return;
      var g = by[r[1]];
      if (!g) { g = by[r[1]] = { id: String(r[1]), n: 0, at: String(r[5]), oleh: String(r[6]), baki: diffDays_(had, tarikh) }; out.push(g); }
      g.n++; g.tajuk = String(r[4]); g.modul = m.label;   // baris terakhir = rekod utama
    });
    return { success: true, list: out.reverse().slice(0, 200) };
  });
}
function sampahPulih(kump) {
  return write_(function () {
    var rows = readRows_(SAMPAH_CFG_).filter(function (r) { return String(r[1]) === String(kump); });
    if (!rows.length) throw new Error('Rekod ini sudah dipulihkan atau sudah tamat 30 hari.');
    var kerja = rows.map(function (r) {
      var m = sampahModul_(String(r[2]));
      if (!m) throw new Error('Bahagian asal rekod ini tidak lagi wujud.');
      var v = JSON.parse(String(r[7]) + String(r[8] || '') + String(r[9] || ''));
      while (v.length < m.cfg.headers.length) v.push('');
      return { m: m, v: v.slice(0, m.cfg.headers.length), ada: !!findRow_(getSheet_(m.cfg), v[0]) };
    });
    // Semak semuanya dahulu, kemudian baru menulis
    kerja.forEach(function (x) {
      var unik = x.m.key === 'dapur' ? 'name' : x.m.key ? MODULES_[x.m.key].uniqueKey : '';
      if (!unik || x.ada) return;
      var i = MODULES_[x.m.key].fields.map(function (f) { return f.k; }).indexOf(unik), nama = String(x.v[i + 1]);
      if (modRows_(x.m.key).some(function (o) { return String(o[unik]).toLowerCase() === nama.toLowerCase(); })) throw new Error('"' + nama + '" sudah wujud semula. Padam atau tukar nama yang baharu dahulu.');
    });
    var nota = '';
    kerja.forEach(function (x) {
      if (x.ada) return;
      if (x.m.key === 'temujanji') {   // acara Google Calendar sudah dipadam bersama rekod asal
        MODULES_.temujanji.fields.forEach(function (f, i) { if (/^event/.test(f.k)) { if (x.v[i + 1]) nota = 'Acara kalendar tidak dikembalikan. Buka temujanji dan simpan semula untuk menciptanya.'; x.v[i + 1] = ''; } });
      }
      if (x.m.cfg === RD_CFG_) {       // gambar rumah berada dalam Sampah Google Drive
        try { (JSON.parse(x.v[11]).photos || []).forEach(function (p) { [p.fid, p.tid].forEach(function (f) { if (f) { try { DriveApp.getFileById(f).setTrashed(false); } catch (e) { nota = 'Sebahagian gambar tidak dapat dikembalikan.'; } } }); }); } catch (e2) {}
      }
      appendRow_(x.m.cfg, x.v);
      if (x.m.key === 'belanja') BJ_DIRTY_ = true;
    });
    var sh = getSheet_(SAMPAH_CFG_);
    rows.forEach(function (r) { var n = findRow_(sh, r[0]); if (n) sh.deleteRow(n); });
    return { success: true, tajuk: String(rows[rows.length - 1][4]), nota: nota };
  });
}

// ==========================================
// PERJALANAN: SENARAI SEMAK BALIK KAMPUNG / BERCUTI
// ==========================================
// Satu baris = satu perjalanan. items = JSON [{ i: id, g: kumpulan, t: perkara, d: 1 jika siap }].
// Tanda dihantar mengikut id perkara supaya dua telefon boleh menanda senarai yang sama serentak.
var JALAN_KUMP_ = ['Dokumen & wang', 'Pakaian', 'Barang mandi', 'Barang anak', 'Ubat', 'Peranti', 'Makanan', 'Kereta', 'Rumah sebelum keluar', 'Lain-lain'];
var JALAN_MAX_ = 150;
var JALAN_ASAS_ = {
  'Dokumen & wang': ['MyKad dan lesen memandu', 'Wang tunai', 'Kad bank', "Kad Touch 'n Go"],
  'Pakaian': ['Baju harian', 'Baju tidur', 'Pakaian dalam', 'Tudung', 'Stoking dan kasut', 'Telekung, sejadah dan kain pelikat'],
  'Barang mandi': ['Berus dan ubat gigi', 'Sabun dan syampu', 'Tuala'],
  'Ubat': ['Ubat harian', 'Ubat demam dan selsema', 'Minyak angin', 'Plaster luka'],
  'Peranti': ['Pengecas telefon', 'Power bank'],
  'Makanan': ['Air minuman', 'Snek perjalanan'],
  'Rumah sebelum keluar': ['Tutup gas', 'Tutup suis yang tidak digunakan', 'Tutup paip air', 'Buang sampah', 'Semak makanan dalam peti sejuk', 'Kunci tingkap', 'Kunci pintu dan pagar']
};
var JALAN_JENIS_ = {
  'Balik kampung': { 'Lain-lain': ['Buah tangan untuk keluarga', 'Baju kenduri atau baju raya'] },
  'Bercuti (hotel)': { 'Dokumen & wang': ['Pengesahan tempahan hotel', 'Tiket masuk tempat menarik'], 'Pakaian': ['Baju mandi'], 'Lain-lain': ['Beg plastik untuk baju kotor', 'Payung'] },
  'Luar negara': { 'Dokumen & wang': ['Pasport (sah lebih 6 bulan)', 'Tiket penerbangan', 'Pengesahan tempahan hotel', 'Visa, jika perlu', 'Insurans perjalanan', 'Mata wang asing'],
                   'Peranti': ['Penyesuai plag', 'SIM perayauan atau eSIM'], 'Lain-lain': ['Timbang bagasi'] }
};
var JALAN_ANAK_ = { 'Dokumen & wang': ['MyKid atau salinan sijil lahir'],
  'Barang anak': ['Lampin pakai buang', 'Tisu basah', 'Susu dan botol', 'Baju lebih', 'Selimut atau bantal kecil', 'Mainan atau buku', 'Stroller atau baby carrier'], 'Ubat': ['Ubat demam anak dan termometer'] };
var JALAN_KERETA_ = ['Angin tayar dan tayar simpanan', 'Minyak hitam', 'Air radiator dan air wiper', 'Lampu dan wiper', 'Isi minyak', "Baki Touch 'n Go", 'Road tax dan insurans masih sah'];
var JALAN_KERUSI_ = 'Kerusi keselamatan anak dipasang';

function jalanItems_(s) {
  try { var a = JSON.parse(s || '[]'); return Array.isArray(a) ? a.filter(function (x) { return x && x.i && x.t; }) : []; } catch (e) { return []; }
}
function jalanIdBaru_(items) {
  var n = 0;
  items.forEach(function (x) { n = Math.max(n, parseInt(String(x.i).substring(1), 36) || 0); });
  return function () { return 'p' + (++n).toString(36); };
}
function jalanSenarai_(jenis, anak, kereta) {
  var out = [], id = jalanIdBaru_([]), T = JALAN_JENIS_[jenis] || {};
  JALAN_KUMP_.forEach(function (g) {
    var l = (JALAN_ASAS_[g] || []).concat(T[g] || []);
    if (anak) l = l.concat(JALAN_ANAK_[g] || []);
    if (kereta && g === 'Kereta') l = l.concat(JALAN_KERETA_, anak ? [JALAN_KERUSI_] : []);
    if (!kereta && g === 'Dokumen & wang') l = l.filter(function (t) { return !/Touch 'n Go/.test(t); });
    l.forEach(function (t) { out.push({ i: id(), g: g, t: t }); });
  });
  return out;
}

MODULES_.jalan = {
  title: 'Perjalanan', sheet: 'Perjalanan', prefix: 'jl_',
  titleOf: function (o) { return '🧳 ' + o.title; },
  fields: [
    fld_('title', 'Nama perjalanan', 'text', { req: true, max: 80 }),
    fld_('start', 'Bertolak', 'date', { req: true }),
    fld_('end', 'Balik', 'date', {}),
    fld_('items', 'Senarai semak (auto)', 'long', { max: 45000, hide: true })
  ],
  beforeSave: function (v) {
    if (!v.end) v.end = v.start;
    if (v.end < v.start) throw new Error('Tarikh balik tidak boleh sebelum tarikh bertolak.');
    v.items = JSON.stringify(jalanItems_(v.items).slice(0, JALAN_MAX_));
  }
};

function jalanKemas_(o) {
  var it = jalanItems_(o.items);
  return { id: o.id, title: o.title, start: o.start, end: o.end || o.start, items: it, n: it.length, siap: it.filter(function (x) { return x.d; }).length };
}
// Ubah satu perjalanan di dalam kunci, sentiasa bermula dengan data terkini dalam Sheet
function jalanUbah_(id, fn) {
  return write_(function () {
    var o = modFindObj_('jalan', id);
    if (!o) throw new Error('Perjalanan tidak dijumpai. Mungkin sudah dipadam.');
    var it = jalanItems_(o.items), r = fn(o, it);
    o.items = JSON.stringify(r || it);
    MODULES_.jalan.beforeSave(o);
    modWriteObj_('jalan', findRow_(getSheet_(modCfg_('jalan')), o.id), o);
    return { success: true, trip: jalanKemas_(o) };
  });
}

function jalanData() {
  return api_(function () {
    return { success: true, today: todayKey_(), kump: JALAN_KUMP_, jenis: Object.keys(JALAN_JENIS_), trips: modRows_('jalan').map(jalanKemas_) };
  });
}
// p: { title, start, end, jenis, anak, kereta } atau { title, start, end, dari: id perjalanan lama }
function jalanBuat(p) {
  return write_(function () {
    p = p || {};
    var items;
    if (p.dari) {
      var lama = modFindObj_('jalan', p.dari);
      if (!lama) throw new Error('Perjalanan asal tidak dijumpai.');
      items = jalanItems_(lama.items).map(function (x) { return { i: x.i, g: x.g, t: x.t }; });
    } else items = jalanSenarai_(p.jenis, !!p.anak, !!p.kereta);
    var id = modInsert_('jalan', { title: p.title, start: p.start, end: p.end, items: JSON.stringify(items) });
    return { success: true, trip: jalanKemas_(modFindObj_('jalan', id)) };
  });
}
function jalanEdit(id, p) {
  p = p || {};
  return jalanUbah_(id, function (o) {
    o.title = str_(p.title, 80);
    if (!o.title) throw new Error('Nama perjalanan diperlukan.');
    o.start = normDate_(p.start, tz_()); parseDateKey_(o.start);
    o.end = p.end ? normDate_(p.end, tz_()) : o.start; parseDateKey_(o.end);
  });
}
// list: [{ i: id perkara, d: siap }]
function jalanTanda(id, list) {
  return jalanUbah_(id, function (o, it) {
    var m = {};
    (list || []).slice(0, JALAN_MAX_).forEach(function (x) { if (x && x.i) m[String(x.i)] = !!x.d; });
    it.forEach(function (x) { if (m.hasOwnProperty(x.i)) { if (m[x.i]) x.d = 1; else delete x.d; } });
  });
}
function jalanTambah(id, kump, teks) {
  return jalanUbah_(id, function (o, it) {
    var g = JALAN_KUMP_.indexOf(kump) > -1 ? kump : 'Lain-lain', baru = jalanIdBaru_(it), ada = {}, n = 0;
    it.forEach(function (x) { ada[x.g + '|' + x.t.toLowerCase()] = 1; });
    String(teks || '').split(/[,\n]+/).map(function (t) { return str_(t, 80); }).filter(Boolean).forEach(function (t) {
      if (ada[g + '|' + t.toLowerCase()]) return;
      if (it.length >= JALAN_MAX_) throw new Error('Senarai sudah penuh (maksimum ' + JALAN_MAX_ + ' perkara).');
      ada[g + '|' + t.toLowerCase()] = 1; it.push({ i: baru(), g: g, t: t }); n++;
    });
    if (!n) throw new Error('Perkara itu kosong atau sudah ada dalam senarai.');
  });
}
// p: { t, g } untuk mengubah, { padam: true } untuk membuang
function jalanItem(id, itemId, p) {
  p = p || {};
  return jalanUbah_(id, function (o, it) {
    if (p.padam) return it.filter(function (x) { return x.i !== itemId; });
    var x = it.filter(function (y) { return y.i === itemId; })[0], t = str_(p.t, 80);
    if (!x) throw new Error('Perkara tidak dijumpai.');
    if (!t) throw new Error('Nama perkara diperlukan.');
    x.t = t;
    if (JALAN_KUMP_.indexOf(p.g) > -1) x.g = p.g;
  });
}

// ---------- BIL & LANGGANAN (sebahagian daripada Bajet) ----------
// Pindahan sekali: bil yang sebenarnya ansuran/pinjaman dipindah ke Hutang & Ansuran (elak komitmen berganda)
var BIL_ANSURAN_RE_ = /ansuran|pinjaman|loan|ptptn|spaylater|atome|hire.?purchase|\baeon\b|kad kredit|credit card|mortgage|\bhp\b/i;
function bilMigrate_() {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('BIL_V2')) return;
  withLock_(30000, function () {
    if (P.getProperty('BIL_V2')) return;
    var sh = getSheet_(modCfg_('bil')), moved = [];
    modRows_('bil').forEach(function (b) {
      if (!BIL_ANSURAN_RE_.test(b.title + ' ' + (b.note || ''))) return;
      var t = b.title.toLowerCase();
      var kind = /ptptn/.test(t) ? 'PTPTN' : /spaylater/.test(t) ? 'SPayLater' : /atome/.test(t) ? 'Atome' : /kad kredit|credit card/.test(t) ? 'Kad Kredit'
        : /rumah|mortgage/.test(t) ? 'Pinjaman Rumah' : /kereta|myvi|axia|bezza|saga|persona|honda|toyota|motor|\bhp\b|hire/.test(t) ? 'Pinjaman Kereta' : 'Lain-lain';
      modInsert_('hutang', { title: b.title, kind: kind, monthly: b.amount, balance: '', endDate: '', pocket: 'Bersama', lastPaid: '',
                             note: b.note || '', payDay: b.due ? Number(b.due.substring(8, 10)) : '', remind: b.remind === '' ? 3 : b.remind });
      moved.push(b);
    });
    moved.map(function (b) { return findRow_(sh, b.id); }).filter(Boolean).sort(function (a, b) { return b - a; }).forEach(function (r) { sh.deleteRow(r); });
    P.setProperty('BIL_V2', JSON.stringify({ at: dkStamp_(), moved: moved.map(function (b) { return b.title; }) }));
  });
}

// Auto-debit: bil berstatus Aktif dengan akaun auto-debit direkod sendiri pada tarikh akhir (termasuk yang tertunggak)
function autoDebitRun_() {
  var today = todayKey_(), list = modRows_('bil').filter(function (b) {
    return b.active !== 'Dihentikan' && b.payer === 'Auto-debit' && b.autoAccount && b.due && b.due <= today;
  });
  if (!list.length) return [];
  return withLock_(10000, function () {
    var refs = {}, accs = {}, done = [];
    modRows_('belanja').forEach(function (t) { if (t.ref) refs[t.ref] = true; });
    modRows_('akaun').forEach(function (a) { accs[a.id] = a; });
    var sh = getSheet_(modCfg_('bil'));
    list.forEach(function (b0) {
      var o = modFindObj_('bil', b0.id), row = findRow_(sh, b0.id), n = 0;
      if (!o || !row) return;
      var who = accs[o.autoAccount] && PIN_WHO_.indexOf(accs[o.autoAccount].owner) > -1 ? accs[o.autoAccount].owner : 'Suami';
      while (o.due && o.due <= today && n++ < 24) {
        var ref = 'BIL:' + o.id + ':' + o.due;
        if (!refs[ref]) {
          modInsert_('belanja', { date: o.due, category: o.category || 'Bil', amount: Number(o.amount) || 0, note: o.title + ' (auto-debit)', who: who,
                                  type: 'Perbelanjaan', pocket: 'Bersama', account: o.autoAccount, ref: ref });
          refs[ref] = true;
          done.push({ title: o.title, amount: Number(o.amount) || 0, date: o.due });
        }
        if (o.due) fixAnchor_(o, 'due');
        o.due = addCycle_(o.due, o.cycle, o.anchor);
      }
      modWriteObj_('bil', row, o);
    });
    return done;
  }, true) || [];
}

// Halaman Bil: bil + bayaran dalam tempoh gaji semasa
function bilData() {
  return api_(function () {
    bilMigrate_();
    autoDebitRun_();
    return bilTeras_();
  });
}
function bilTeras_() {
  var today = todayKey_(), per = budgetPeriod_(today, payDates_()), bills = modRows_('bil'), byId = {}, byTitle = {};
  bills.forEach(function (b) { byId[b.id] = b; byTitle[String(b.title).toLowerCase()] = b; });
  var paid = [];
  modRows_('belanja').forEach(function (t) {
    if (txType_(t) !== 'Perbelanjaan' || t.date < per.start || t.date > per.end) return;
    var m = /^BIL:([^:]+):/.exec(t.ref || ''), b = m ? byId[m[1]] : null;
    if (!b && !t.ref && t.category === 'Bil') b = byTitle[String(t.note || '').replace(/ \(auto-debit\)$/, '').toLowerCase()] || null;
    if (!b && !m) return;
    paid.push({ id: t.id, billId: b ? b.id : (m ? m[1] : ''), title: b ? b.title : t.note, date: t.date, amount: Number(t.amount) || 0,
                account: t.account, who: t.who, auto: / \(auto-debit\)$/.test(t.note || '') });
  });
  paid.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  var info = null; try { info = JSON.parse(prop_('BIL_V2') || 'null'); } catch (e) {}
  return { success: true, today: today, period: per, bills: bills, paid: paid, moved: info && info.moved && info.moved.length ? info.moved : [] };
}

function budgetSummary() {
  return api_(function () { var r = bajetPenuh_(CURRENT_WHO_ || 'Suami'); selepasTulis_(); return r; });   // kunci diambil hanya apabila ada rekod automatik
}

// Ringkasan + senarai setiap halaman Bajet dalam satu jawapan. Semua sheet ini sudah dibaca oleh budgetCore_
// (ROWS_CACHE_), jadi tambahannya hampir percuma dan app boleh membuka Akaun, Bil, Berulang dan lain-lain serta-merta.
function bajetPenuh_(who) {
  var r = budgetCore_(who), per = r.period, s = {};
  var cuba = function (k, fn) { try { s[k] = fn(); } catch (e) { console.error('bajet ' + k, e); } };   // satu bahagian rosak tidak menghalang yang lain
  cuba('belanja', function () { return modRows_('belanja').filter(function (t) { return t.date >= per.start && t.date <= per.end; }); });
  ['bajet', 'akaun', 'hutang', 'berulang', 'sumberGaji', 'jadualGaji'].forEach(function (k) { cuba(k, function () { return modRows_(k); }); });
  cuba('bil', bilTeras_);
  cuba('tabung', function () { return { success: true, period: per, goals: tabungState_(per) }; });
  cuba('analitik', analitikTeras_);
  r.senarai = s;
  return r;
}

// Akaun yang ditunjuk dalam Bajet, pilihan setiap orang. BAKI_PILIH_<who> = {"id akaun":1|0}; {} = belum memilih.
// Akaun yang tidak dipilih juga dikeluarkan dari "Boleh belanja" orang itu (app dan ringkasan harian).
function bakiPilih_(who) { try { return JSON.parse(prop_('BAKI_PILIH_' + who) || '{}') || {}; } catch (e) { return {}; } }
function bakiTunjuk_(a, pilih, me) { return a.id in pilih ? !!pilih[a.id] : a.owner === me && a.kind !== 'Simpanan'; }   // sama dengan bakiTunjuk (Index.html)
function setBakiPilih(pilih) {   // null = kembali kepada paparan asal
  return write_(function () {
    var k = 'BAKI_PILIH_' + (CURRENT_WHO_ === 'Isteri' ? 'Isteri' : 'Suami'), o = {}, n = 0;
    if (pilih) {
      modRows_('akaun').forEach(function (a) { if (a.id in pilih) { o[a.id] = pilih[a.id] ? 1 : 0; n += o[a.id]; } });
      if (!n) throw new Error('Pilih sekurang-kurangnya satu akaun.');
      props_().setProperty(k, JSON.stringify(o));
    } else props_().deleteProperty(k);
    return { success: true, bakiPilih: o };
  });
}

function budgetCore_(meWho) {
  ensureFinanceSeed_();
  try { bilMigrate_(); autoDebitRun_(); } catch (eA) { console.error('autoDebit', eA); }
  var today = todayKey_(), dates = payDates_();
  var made = ensureSalary_(dates, today);
  try { made += berulangRun_(dates, today); } catch (eR) { console.error('berulang run', eR); }
  var per = budgetPeriod_(today, dates), txns = modRows_('belanja'), accRows = modRows_('akaun');
  var c = computeBudget_({ today: today, per: per, txns: txns, accounts: accRows, me: meWho });
  var commits = commitments_(per, txns);
  var left = r2_(commits.reduce(function (s, x) { return s + x.left; }, 0));
  // Q1: Boleh belanja = baki semua akaun, atau akaun yang dipilih (tanpa simpanan; kad kredit sebagai hutang) - komitmen belum dibayar
  var pilih = bakiPilih_(meWho);
  c.totals.bolehDari = !Object.keys(pilih).length ? c.totals.all :
    r2_(c.accounts.filter(function (a) { return a.kind !== 'Simpanan' && bakiTunjuk_(a, pilih, meWho); }).reduce(function (s, a) { return s + a.balance; }, 0));
  c.totals.commitLeft = left;
  c.totals.boleh = r2_(c.totals.bolehDari - left);
  c.totals.sehari = r2_(Math.max(0, c.totals.boleh) / Math.max(1, per.daysLeft));
  c.accounts.forEach(function (a) { var r = accRows.filter(function (x) { return x.id === a.id; })[0]; if (a.kind === 'Kad kredit' && r) a.card = kadInfo_(r, a.balance, txns, today); });
  var lastPay = dates.length ? dates[dates.length - 1] : '';
  return {
    success: true, me: meWho, period: per, salaryAdded: made, bakiPilih: pilih,
    accounts: c.accounts, byCat: c.byCat, totals: c.totals,
    commitments: commits, commitTotal: r2_(commits.reduce(function (s, x) { return s + x.amount; }, 0)), commitLeft: left,
    cats: modRows_('kategori'), teka: tekaanKat_(txns, modRows_('kategori')),
    scheduleWarn: per.warn || (lastPay && diffDays_(today, lastPay) < 60 ? 'Jadual Gaji hanya sehingga ' + lastPay + '. Masukkan tarikh gaji tahun hadapan daripada pekeliling JANM.' : '')
  };
}

// ---------- ANALITIK BAJET ----------
// Pengiraan tulen supaya boleh diuji: tempoh-tempoh gaji, belanja harian tempoh semasa,
// kategori (semasa vs lepas), siapa berbelanja, transaksi terbesar dan unjuran.
function computeAnalytics_(o) {
  // o: { today, periods: [{start,end}] (lama -> baharu, terakhir = semasa), txns }
  var amt = function (t) { return Number(t.amount) || 0; };
  var isExp = function (t) { return txType_(t) === 'Perbelanjaan'; };
  var inP = function (p) { return o.txns.filter(function (t) { return t.date >= p.start && t.date <= p.end; }); };
  var periods = o.periods.map(function (p) {
    var l = inP(p);
    return { start: p.start, end: p.end,
             income: r2_(l.filter(function (t) { return txType_(t) === 'Pendapatan'; }).reduce(function (s, t) { return s + amt(t); }, 0)),
             expense: r2_(l.filter(isExp).reduce(function (s, t) { return s + amt(t); }, 0)) };
  });
  var cur = o.periods[o.periods.length - 1], prev = o.periods.length > 1 ? o.periods[o.periods.length - 2] : null;
  var curExp = inP(cur).filter(isExp), prevExp = prev ? inP(prev).filter(isExp) : [];

  // Belanja harian tempoh semasa (hingga hari ini)
  var daily = [], last = o.today < cur.end ? o.today : cur.end;
  for (var d = cur.start; d <= last; d = addDays_(d, 1)) {
    daily.push({ date: d, amount: r2_(curExp.filter(function (t) { return t.date === d; }).reduce(function (s, t) { return s + amt(t); }, 0)) });
  }
  var elapsed = daily.length, totalDays = diffDays_(cur.start, cur.end) + 1;
  var spent = periods[periods.length - 1].expense;
  // Perbandingan adil: tempoh lepas pada hari yang sama (hari ke-N)
  var prevSame = 0;
  if (prev) {
    var cut = addDays_(prev.start, elapsed - 1);
    prevSame = r2_(prevExp.filter(function (t) { return t.date <= cut; }).reduce(function (s, t) { return s + amt(t); }, 0));
  }

  var catOf = function (list) { var m = {}; list.forEach(function (t) { var c = t.category || 'Lain-lain'; m[c] = r2_((m[c] || 0) + amt(t)); }); return m; };
  var cc = catOf(curExp), pc = catOf(prevExp);
  var cats = Object.keys(cc).map(function (c) { return { name: c, amount: cc[c], prev: pc[c] || 0 }; })
    .sort(function (a, b) { return b.amount - a.amount; });

  var who = { Suami: 0, Isteri: 0, Lain: 0 };
  curExp.forEach(function (t) { var k = (t.who === 'Suami' || t.who === 'Isteri') ? t.who : 'Lain'; who[k] = r2_(who[k] + amt(t)); });

  var top = curExp.slice().sort(function (a, b) { return amt(b) - amt(a); }).slice(0, 5)
    .map(function (t) { return { date: t.date, amount: amt(t), category: t.category, note: t.note || '', who: t.who || '' }; });

  return {
    periods: periods, daily: daily, cats: cats, who: who, top: top,
    elapsed: elapsed, totalDays: totalDays, spent: spent, prevSame: prevSame,
    avgDaily: r2_(spent / Math.max(1, elapsed)),
    projected: r2_(spent / Math.max(1, elapsed) * totalDays)
  };
}

function budgetAnalytics() { return api_(analitikTeras_); }
function analitikTeras_() {
  var today = todayKey_(), dates = payDates_();
  var per = budgetPeriod_(today, dates);
  var starts = dates.filter(function (d) { return d <= per.start; }).slice(-6);
  if (!starts.length || starts[starts.length - 1] !== per.start) starts.push(per.start);
  var periods = starts.map(function (st, i) {
    return { start: st, end: i < starts.length - 1 ? addDays_(starts[i + 1], -1) : per.end };
  });
  var a = computeAnalytics_({ today: today, periods: periods, txns: modRows_('belanja') });
  a.success = true;
  a.period = per;
  try { a.report = laporanTempoh_(today); } catch (eR) { a.report = null; }
  return a;
}

// Simpan transaksi dari butang ＋ RM (Perbelanjaan / Pendapatan / Pindahan)
function txnSave(rec) {
  rec = rec || {};
  if (POCKETS_.indexOf(rec.pocket) === -1) rec.pocket = 'Bersama';   // lajur lama dikekalkan; tidak lagi digunakan
  if (rec.type === 'Pindahan') {
    if (!rec.account || !rec.toAccount || rec.account === rec.toAccount) return { success: false, message: 'Pilih akaun asal dan akaun destinasi yang berbeza.' };
    rec.category = 'Pindahan';
  }
  if (!rec.who) rec.who = CURRENT_WHO_;
  if (rec.category !== 'Kenderaan') rec.vehicleId = '';
  if (rec.id || !/^[a-z0-9]{10,40}$/.test(String(rec.tel || ''))) return modSave('belanja', rec);
  // Rekod baharu dengan kod telefon: mungkin sudah sampai dalam cubaan terdahulu yang jawapannya hilang
  return write_(function () {
    var cfg = modCfg_('belanja'), sh = getSheet_(cfg), n = sh.getLastRow() - 1;
    var lajur = MODULES_.belanja.fields.map(function (f) { return f.k; }).indexOf('tel') + 2;
    var kod = n > 0 ? sh.getRange(2, lajur, n, 1).getValues() : [];
    for (var i = kod.length - 1; i >= 0; i--) if (String(kod[i][0]) === rec.tel) return { success: true, id: String(sh.getRange(i + 2, 1).getValue()), ulang: true };
    if (readRows_(SAMPAH_CFG_).some(function (r) { return String(r[2]) === cfg.name && String(r[7]).indexOf('"' + rec.tel + '"') > -1; })) return { success: true, ulang: true };   // sudah direkod, kemudian dipadam
    return modSave('belanja', rec);
  });
}


// Bayar ansuran: catat belanja + kurangkan baki hutang
// lihat: 'lastPaid|balance' yang dilihat pengguna semasa borang dibuka
function hutangPaid(id, date, amount, account, lihat) {
  return write_(function () {
    var dkey = date ? normDate_(date, tz_()) : todayKey_();
    parseDateKey_(dkey);
    var sh = getSheet_(modCfg_('hutang')), row = findRow_(sh, id);
    if (!row) throw new Error('Hutang tidak dijumpai.');
    var h = modFindObj_('hutang', id), amt = Number(amount) || Number(h.monthly) || 0;
    if (!(amt > 0)) throw new Error('Jumlah tidak sah.');
    if (lihat != null && String(lihat) !== (h.lastPaid || '') + '|' + h.balance) throw new Error('Ansuran ini sudah direkod atau hutang telah dikemas kini. Semak baki terkini dahulu.');
    var tid = modInsert_('belanja', { date: dkey, amount: amt, category: 'Ansuran & Hutang', note: h.title, type: 'Perbelanjaan', pocket: 'Bersama',
                            who: CURRENT_WHO_, account: account || defaultAccount_(CURRENT_WHO_), ref: 'HUTANG:' + h.id + ':' + dkey.substring(0, 7) });
    if (h.balance !== '') h.balance = Math.max(0, r2_(Number(h.balance) - amt));
    h.lastPaid = dkey;
    modWriteObj_('hutang', row, h);
    return { success: true, balance: h.balance, id: tid };
  });
}

// ==========================================
// BOT TELEGRAM
// ==========================================
// Mesej disemak setiap minit (getUpdates) oleh pencetus masa, bukan webhook: web app Apps Script
// menjawab POST dengan pengalihan 302 yang Telegram anggap sebagai ralat. doPost hanya untuk notifikasi bank.
// Hanya dua sembang yang telah disambungkan (kod sekali guna dari app, selepas log masuk PIN) dilayan.
// Script Properties: TELEGRAM_BOT_TOKEN (anda), TG_CHAT_SUAMI / TG_CHAT_ISTERI, TG_OFFSET, TG_BOT_USERNAME (automatik).

// Satu-satunya tempat alamat Telegram dibina. Ralat asal tidak diteruskan kerana ia boleh mengandungi token.
function tgFetch_(pra, laluan, opt) {
  try { return UrlFetchApp.fetch('https://api.telegram.org' + pra + prop_('TELEGRAM_BOT_TOKEN') + laluan, opt || {}); }
  catch (e) { throw new Error('Sambungan ke Telegram gagal. Cuba lagi sebentar.'); }
}

function tgApi_(method, payload) {
  var token = prop_('TELEGRAM_BOT_TOKEN');
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN belum ditetapkan dalam Script Properties.');
  var res = tgFetch_('/bot', '/' + method, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: JSON.stringify(payload || {})
  });
  var j = {};
  try { j = JSON.parse(res.getContentText()); } catch (e) { j = { ok: false, description: 'HTTP ' + res.getResponseCode() }; }
  return j;
}

function tgPollActive_() {
  try { return ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'telegramPoll'; }); } catch (e) { return null; }
}

// Q3: suis notifikasi Telegram setiap orang. TG_OFF_<who> = {"acara":1,...} (yang dimatikan)
var TG_NOTIF_ = ['acara', 'malam', 'had', 'laporan'];
function tgOff_(who) { try { return JSON.parse(prop_('TG_OFF_' + who) || '{}') || {}; } catch (e) { return {}; } }
function tgOn_(who, type) { return !tgOff_(who)[type]; }
function tgNotif(type, on) {
  return api_(function () {
    if (TG_NOTIF_.indexOf(type) < 0) throw new Error('Jenis notifikasi tidak sah.');
    var w = CURRENT_WHO_ === 'Isteri' ? 'Isteri' : 'Suami', o = tgOff_(w);
    if (on) delete o[type]; else o[type] = 1;
    PropertiesService.getScriptProperties().setProperty('TG_OFF_' + w, JSON.stringify(o));
    return { success: true, off: o };
  });
}
function tgMasa_(ms) {
  var P = PropertiesService.getScriptProperties(), d = todayKey_(), cur = String(P.getProperty('TG_RT') || '').split('|');
  var tot = cur[0] === d ? Number(cur[1]) || 0 : 0, runs = cur[0] === d ? Number(cur[2]) || 0 : 0;
  P.setProperty('TG_RT', d + '|' + (tot + ms) + '|' + (runs + 1));
}

function telegramStatus() {
  return api_(function () {
    return { success: true, tokenSet: !!prop_('TELEGRAM_BOT_TOKEN'), bot: prop_('TG_BOT_USERNAME') || '',
             linked: { Suami: !!prop_('TG_CHAT_SUAMI'), Isteri: !!prop_('TG_CHAT_ISTERI') }, polling: tgPollActive_(), me: CURRENT_WHO_,
             group: prop_('TG_GROUP') ? { title: prop_('TG_GROUP_TITLE') || 'Group keluarga' } : null,
             digestTo: tgDigestTo_(), feedOn: prop_('TG_FEED_ON') !== '0', esokTime: prop_('ESOK_TIME') || '20:30',
             kerjaTime: kerjaJam_(CURRENT_WHO_ === 'Isteri' ? 'Isteri' : 'Suami'),
             off: tgOff_(CURRENT_WHO_ === 'Isteri' ? 'Isteri' : 'Suami'), lastPoll: prop_('TG_LAST_POLL') || '', lastError: prop_('TG_LAST_ERROR') || '',
             runtime: (function () { var c = String(prop_('TG_RT') || '').split('|'); return c[0] === todayKey_() ? { ms: Number(c[1]) || 0, runs: Number(c[2]) || 0 } : { ms: 0, runs: 0 }; })() };
  });
}

// Sahkan token, buang webhook lama, daftar menu arahan, hidupkan semakan setiap minit
function telegramSetup() {
  return api_(function () {
    var me = tgApi_('getMe', {});
    if (!me.ok) throw new Error('Token bot tidak sah: ' + (me.description || '') + '. Semak TELEGRAM_BOT_TOKEN.');
    PropertiesService.getScriptProperties().setProperty('TG_BOT_USERNAME', me.result.username);
    tgApi_('deleteWebhook', { drop_pending_updates: false });
    tgApi_('setMyCommands', { commands: [
      { command: 'hariini', description: 'Ringkasan hari ini' },
      { command: 'beli', description: 'Tambah barang: /beli susu, roti' },
      { command: 'senarai', description: 'Senarai beli (tekan untuk masuk troli)' },
      { command: 'tugas', description: 'Tambah tugasan: /tugas buang sampah esok' },
      { command: 'tugasan', description: 'Tugasan anda (tekan untuk tanda siap)' },
      { command: 'kerja', description: 'Kerja ofis: /kerja siapkan laporan esok' },
      { command: 'acara', description: 'Tambah acara: /acara klinik esok 10pg' },
      { command: 'lauk', description: 'Lauk anak dalam chiller / freezer' },
      { command: 'esok', description: 'Acara esok' },
      { command: 'minggu', description: 'Acara 7 hari akan datang' },
      { command: 'bantuan', description: 'Senarai arahan' }
    ] });
    try {
      ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'telegramPoll') ScriptApp.deleteTrigger(t); });
      ScriptApp.newTrigger('telegramPoll').timeBased().everyMinutes(1).create();
    } catch (e) { throw new Error('Tidak dapat mencipta pencetus: ' + e.message + '. Jalankan telegramSetupEditor sekali dari editor.'); }
    return { success: true, bot: me.result.username };
  });
}

// Pilihan: jalankan dari editor jika kebenaran pencetus belum diberi
function telegramSetupEditor() {
  if (!fromTriggerOrEditor_()) return { success: false, message: 'Hanya dari editor.' };
  AUTH_OK_ = true;
  return telegramSetup();
}

// Kod sekali guna (15 minit) untuk menyambung akaun Telegram kepada orang yang sedang log masuk
// kind 'group': pautan menambah bot ke group dan menyambung group itu
function telegramPairCode(kind) {
  return api_(function () {
    if (CURRENT_WHO_ !== 'Suami' && CURRENT_WHO_ !== 'Isteri') throw new Error('Sila log masuk dahulu.');
    var bot = prop_('TG_BOT_USERNAME');
    if (!bot) throw new Error('Sambungkan bot dahulu.');
    var g = kind === 'group';
    if (g && !prop_('TG_CHAT_' + CURRENT_WHO_.toUpperCase())) throw new Error('Sambung Telegram anda sendiri dahulu, kemudian sambung group.');
    var code = Utilities.getUuid().replace(/-/g, '').substring(0, 10);
    CacheService.getScriptCache().put('tgpair_' + code, (g ? 'G:' : '') + CURRENT_WHO_, 900);
    return { success: true, code: code, link: 'https://t.me/' + bot + (g ? '?startgroup=' : '?start=') + code };
  });
}

function tgDigestTo_() {
  var v = prop_('TG_DIGEST_TO');
  return ['group', 'peribadi', 'kedua'].indexOf(v) > -1 ? v : 'group';
}

function telegramGroupSettings(o) {
  return api_(function () {
    o = o || {};
    var p = PropertiesService.getScriptProperties();
    if (['group', 'peribadi', 'kedua'].indexOf(o.digestTo) > -1) p.setProperty('TG_DIGEST_TO', o.digestTo);
    if (typeof o.feedOn === 'boolean') p.setProperty('TG_FEED_ON', o.feedOn ? '1' : '0');
    if (o.esokTime === 'off' || /^\d{2}:\d{2}$/.test(String(o.esokTime || ''))) p.setProperty('ESOK_TIME', o.esokTime);
    if (o.kerjaTime === 'off' || /^\d{2}:\d{2}$/.test(String(o.kerjaTime || ''))) p.setProperty('KERJA_JAM_' + (CURRENT_WHO_ === 'Isteri' ? 'ISTERI' : 'SUAMI'), o.kerjaTime);
    return { success: true };
  });
}

function telegramGroupUnlink() {
  return api_(function () {
    var p = PropertiesService.getScriptProperties(), gid = prop_('TG_GROUP');
    if (gid) { try { tgSend_(gid, 'Group ini telah diputuskan daripada Hub Rumah Tangga oleh ' + CURRENT_WHO_ + '.'); } catch (e) {} }
    ['TG_GROUP', 'TG_GROUP_TITLE', 'TG_FEED'].forEach(function (k) { p.deleteProperty(k); });
    return { success: true };
  });
}

// ---------- Suapan perubahan ke group ----------
// Setiap perubahan dicatat dalam baris gilir, kemudian dihantar sebagai SATU mesej pada semakan minit berikutnya.
var TG_QUIET_ = false;
var TG_PHOTO_ = null;   // gambar dalam mesej semasa (untuk /km)   // true semasa arahan ditaip dalam group (bot sudah membalas di situ)
var TG_FEED_LBL_ = {
  shopAdd: '🛒 tambah barang', shopBuy: '✅ sudah beli', shopUndo: '↩️ belum beli semula', shopDel: '🗑 padam barang',
  taskAdd: '📝 tugasan baharu', taskDone: '☑️ tugasan siap', taskDel: '🗑 padam tugasan', event: '📅 acara baharu',
  dkHabis: '🔴 habis', dkSikit: '🟡 tinggal sikit', dkSelesai: '🧾 selesai beli'
};
function tgFeed_(kind, text) {
  try {
    if (TG_QUIET_ || !TG_FEED_LBL_[kind] || prop_('TG_FEED_ON') === '0' || !prop_('TG_GROUP')) return;
    var p = PropertiesService.getScriptProperties(), q = [];
    try { q = JSON.parse(p.getProperty('TG_FEED') || '[]'); } catch (e) { q = []; }
    q.push([CURRENT_WHO_ || '', kind, str_(text, 120)]);
    var keep = q.slice(-50), js = JSON.stringify(keep);
    while (js.length > 8000 && keep.length > 1) { keep.shift(); js = JSON.stringify(keep); }   // had 9KB satu nilai Script Properties
    p.setProperty('TG_FEED', js);
  } catch (e2) { console.error('tgFeed_', e2); }
}
function tgFlushFeed_() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('TG_FEED')) return;
  var raw = withLock_(5000, function () { var r = p.getProperty('TG_FEED'); p.deleteProperty('TG_FEED'); return r || ''; }, true);
  if (raw === undefined) return;   // kunci sibuk: cuba lagi minit berikutnya
  var gid = prop_('TG_GROUP'), q = [];
  try { q = JSON.parse(raw || '[]'); } catch (e) { q = []; }
  if (!gid || !q.length) return;
  // Gabungkan mengikut orang + jenis, susunan asal dikekalkan
  var groups = [], idx = {};
  q.forEach(function (x) {
    var k = x[0] + '|' + x[1];
    if (!(k in idx)) { idx[k] = groups.length; groups.push({ who: x[0], kind: x[1], items: [] }); }
    if (groups[idx[k]].items.indexOf(x[2]) < 0) groups[idx[k]].items.push(x[2]);
  });
  var e = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var lines = groups.map(function (g) {
    return '<b>' + e(g.who || 'Seseorang') + '</b> ' + TG_FEED_LBL_[g.kind] + ': ' + e(g.items.join(', '));
  });
  var r = tgSend_(gid, '🔔 Perubahan terkini\n' + lines.join('\n'), null, true);
  if (!r.ok) console.error('tgFlushFeed_', r.description);
}

function telegramUnlink() {
  return api_(function () {
    if (CURRENT_WHO_ !== 'Suami' && CURRENT_WHO_ !== 'Isteri') throw new Error('Sila log masuk dahulu.');
    PropertiesService.getScriptProperties().deleteProperty('TG_CHAT_' + CURRENT_WHO_.toUpperCase());
    return { success: true };
  });
}

// Pencetus setiap minit
function telegramPoll(e) {
  if (!fromTriggerOrEditor_(e)) return;
  var t0 = Date.now();
  try { tgPollCore_(); } finally { try { tgMasa_(Date.now() - t0); } catch (eM) {} }
}

// Proses mesej yang menunggu. Pulangkan { ok, count, error } untuk diagnosis.
function tgPollCore_() {
  if (!prop_('TELEGRAM_BOT_TOKEN')) return { ok: false, count: 0, error: 'Tiada token' };
  var cache = CacheService.getScriptCache();
  if (cache.get('tg_polling')) return { ok: true, count: 0, busy: true };   // elak dua semakan bertindih
  cache.put('tg_polling', '1', 50);
  var props = PropertiesService.getScriptProperties(), count = 0, lastErr = '';
  try {
    var offset = Number(props.getProperty('TG_OFFSET')) || 0;
    var r = tgApi_('getUpdates', { offset: offset, timeout: 0, limit: 50, allowed_updates: ['message', 'callback_query', 'my_chat_member'] });
    if (!r.ok) { lastErr = r.description || 'getUpdates gagal'; props.setProperty('TG_LAST_ERROR', fmt_(new Date(), 'dd/MM HH:mm') + ' ' + lastErr); return { ok: false, count: 0, error: lastErr }; }
    (r.result || []).forEach(function (u) {
      offset = Math.max(offset, u.update_id + 1);
      props.setProperty('TG_OFFSET', String(offset));   // simpan dahulu: kegagalan satu mesej tidak diulang tanpa henti
      try { tgHandle_(u); count++; }
      catch (err) { lastErr = tapisRahsia_(err && err.message || err); props.setProperty('TG_LAST_ERROR', fmt_(new Date(), 'dd/MM HH:mm') + ' ' + lastErr); console.error('tg', err); }
    });
    TG_QUIET_ = false;
    props.setProperty('TG_LAST_POLL', fmt_(new Date(), 'dd/MM/yyyy HH:mm:ss'));
    try { tgFlushFeed_(); } catch (eF) { console.error('feed', eF); }
    try { esokBawaTick_(); } catch (eB) { console.error('esok', eB); }
    try { laporanTick_(); } catch (eL) { console.error('laporan', eL); }
    try { kerjaPagiTick_(); } catch (eK) { console.error('kerja', eK); }
    try { tugasMalamTick_(); } catch (eM) { console.error('malam', eM); }
    try { ntTick_(); } catch (eN) { console.error('notif', eN); }
    try { acaraTick_(); } catch (eAc) { console.error('acara', eAc); }
    return { ok: !lastErr, count: count, error: lastErr };
  } finally { cache.remove('tg_polling'); }
}

// Butang "Semak sekarang" dalam app: proses mesej serta-merta dan laporkan keadaan bot
function telegramCheckNow() {
  return api_(function () {
    var who = CURRENT_WHO_;
    var me = tgApi_('getMe', {}), wh = tgApi_('getWebhookInfo', {});
    var res = me.ok ? tgPollCore_() : { ok: false, count: 0, error: me.description };
    AUTH_OK_ = true; CURRENT_WHO_ = who;   // pemprosesan mesej menukar pengguna semasa; pulihkan
    return { success: true, tokenOk: !!me.ok, tokenError: me.ok ? '' : (me.description || ''),
             webhookUrl: wh.ok && wh.result ? wh.result.url : '', pending: wh.ok && wh.result ? wh.result.pending_update_count : null,
             trigger: tgPollActive_(), processed: res.count, error: res.error || '',
             lastPoll: prop_('TG_LAST_POLL'), lastError: tapisRahsia_(prop_('TG_LAST_ERROR')),
             linked: { Suami: !!prop_('TG_CHAT_SUAMI'), Isteri: !!prop_('TG_CHAT_ISTERI') }, group: !!prop_('TG_GROUP') };
  });
}

// Dalam sembang peribadi, chat.id = id pengguna Telegram; jadi id pengirim dalam group dipadankan dengan nilai yang sama
function tgWhoOf_(chatId) {
  if (chatId == null || chatId === '') return '';
  chatId = String(chatId);
  if (prop_('TG_CHAT_SUAMI') === chatId) return 'Suami';
  if (prop_('TG_CHAT_ISTERI') === chatId) return 'Isteri';
  return '';
}

function tgSend_(chatId, text, keyboard, html) {
  var p = { chat_id: chatId, text: String(text).substring(0, 4000) };
  if (html) { p.parse_mode = 'HTML'; p.disable_web_page_preview = true; }
  if (keyboard) p.reply_markup = { inline_keyboard: keyboard };
  return tgApi_('sendMessage', p);
}

var TG_HELP_ = 'Arahan:\n' +
  '/hariini - ringkasan hari ini\n' +
  '/beli susu, roti, telur - tambah ke senarai beli\n' +
  '/senarai - senarai beli ikut lorong (tekan butang untuk masuk troli)\n' +
  '/tugas buang sampah esok - tambah tugasan (hari ini, esok, lusa atau 25/12)\n' +
  '/tugas mop lantai untuk isteri setiap sabtu - tugasan berulang\n' +
  '/tugasan - tugasan anda (tekan butang untuk tanda siap)\n' +
  '/kerja siapkan laporan esok - tambah kerja ofis (/kerja sahaja untuk lihat senarai)\n' +
  '/acara klinik anak esok 10pg - tambah acara kalendar\n' +
  '/lauk - lauk anak dalam chiller / freezer\n' +
  '/esok - acara esok · /minggu - acara 7 hari\n' +
  '/km 45230 - kemas kini odometer (atau hantar gambar meter dengan kapsyen /km)\n' +
  '\nDalam sembang peribadi, taip atau hantar terus:\n' +
  '12.50 nasi lemak - rekod belanja\n' +
  'Gambar resit - rekod belanja (tanpa kapsyen)\n' +
  'beli susu, roti - tambah ke senarai beli\n' +
  'tugas buang sampah esok - tambah tugasan\n' +
  'kerja siapkan laporan esok - tambah kerja ofis';

function tgHandle_(u) {
  TG_QUIET_ = false;
  if (u.callback_query) return tgCallback_(u.callback_query);
  if (u.my_chat_member) {   // bot dibuang dari group keluarga
    var mc = u.my_chat_member, ns = mc.new_chat_member && mc.new_chat_member.status;
    if (mc.chat && String(mc.chat.id) === prop_('TG_GROUP') && (ns === 'left' || ns === 'kicked')) {
      ['TG_GROUP', 'TG_GROUP_TITLE', 'TG_FEED'].forEach(function (k) { PropertiesService.getScriptProperties().deleteProperty(k); });
    }
    return;
  }
  var m = u.message;
  if (!m || !m.chat) return;
  var props = PropertiesService.getScriptProperties();
  // Group ditukar kepada supergroup: id berubah
  if (m.migrate_to_chat_id && String(m.chat.id) === prop_('TG_GROUP')) { props.setProperty('TG_GROUP', String(m.migrate_to_chat_id)); return; }
  var isGroup = m.chat.type === 'group' || m.chat.type === 'supergroup';
  // Gambar dengan kapsyen arahan (cth. /km) dilayan seperti teks. Gambar lain dalam sembang peribadi dianggap resit.
  var raw = typeof m.text === 'string' ? m.text : (m.photo ? (typeof m.caption === 'string' ? m.caption : isGroup ? null : '') : null);
  if ((!isGroup && m.chat.type !== 'private') || raw === null) return;
  TG_PHOTO_ = m.photo || null;
  var chatId = m.chat.id, text = raw.trim();
  if (isGroup) return tgGroupMsg_(m, chatId, text);

  // Sambungan: /start KOD (kod dari app)
  var st = text.match(/^\/start(?:@\w+)?\s+([a-f0-9]{10})$/i);
  if (st) {
    var cache = CacheService.getScriptCache(), who = cache.get('tgpair_' + st[1].toLowerCase());
    if (!who) return tgSend_(chatId, 'Kod sambungan tidak sah atau sudah tamat. Jana kod baharu dalam app: Lagi > Bot Telegram.');
    if (who.indexOf('G:') === 0) return tgSend_(chatId, 'Kod ini untuk group. Gunakan butang "Sambung group" dalam app dan pilih group keluarga anda.');
    cache.remove('tgpair_' + st[1].toLowerCase());
    var other = who === 'Suami' ? 'Isteri' : 'Suami';
    if (prop_('TG_CHAT_' + other.toUpperCase()) === String(chatId)) return tgSend_(chatId, 'Akaun Telegram ini sudah disambungkan sebagai ' + other + '.');
    PropertiesService.getScriptProperties().setProperty('TG_CHAT_' + who.toUpperCase(), String(chatId));
    return tgSend_(chatId, '✅ Disambungkan sebagai ' + who + '. Ringkasan harian akan dihantar ke sini.\n\n' + TG_HELP_);
  }

  var who2 = tgWhoOf_(chatId);
  if (!who2) return tgSend_(chatId, 'Akaun Telegram ini belum disambungkan. Buka Hub Rumah Tangga > Lagi > Bot Telegram dan tekan "Sambung Telegram saya".');
  return tgCommand_(chatId, who2, text, false);
}

// Mesej dalam group. Hanya group keluarga yang disambungkan dilayan, dan hanya daripada Suami/Isteri.
function tgGroupMsg_(m, chatId, text) {
  var props = PropertiesService.getScriptProperties(), gid = prop_('TG_GROUP');
  var who = tgWhoOf_(m.from && m.from.id);
  var cmd = text.match(/^\/(\w+)(?:@(\w+))?\s*([\s\S]*)$/);
  if (!cmd) return;   // perbualan biasa dalam group diabaikan
  var bot = prop_('TG_BOT_USERNAME');
  if (cmd[2] && bot && cmd[2].toLowerCase() !== bot.toLowerCase()) return;   // arahan untuk bot lain
  var c = cmd[1].toLowerCase(), arg = cmd[3].trim();

  if (String(chatId) !== gid) {
    // Sambung group: /start KOD (dari pautan app) atau /sambung oleh Suami/Isteri yang sudah disambungkan
    var ok = '';
    if (c === 'start' && /^[a-f0-9]{10}$/i.test(arg)) {
      var cache = CacheService.getScriptCache(), v = cache.get('tgpair_' + arg.toLowerCase());
      if (v && v.indexOf('G:') === 0) { cache.remove('tgpair_' + arg.toLowerCase()); ok = v.substring(2); }
    } else if (c === 'sambung' && who) ok = who;
    if (!ok) {
      if (c === 'start' || c === 'sambung') tgSend_(chatId, 'Group ini belum disambungkan. Dalam app: Lagi > Bot Telegram > Sambung group.');
      return;
    }
    if (gid && gid !== String(chatId)) { try { tgSend_(gid, 'Hub Rumah Tangga kini disambungkan ke group lain.'); } catch (e) {} }
    props.setProperty('TG_GROUP', String(chatId));
    props.setProperty('TG_GROUP_TITLE', str_(m.chat.title || 'Group keluarga', 80));
    return tgSend_(chatId, '✅ Group ini disambungkan oleh ' + ok + '.\n\nSetiap perubahan pada senarai beli, tugasan dan acara akan dimaklumkan di sini. ' +
      'Ringkasan harian keluarga (tanpa bajet) juga dihantar ke sini.\n\n' + TG_HELP_);
  }
  if (!who) return;   // ahli lain dalam group tidak dilayan
  if (c === 'putus') {
    ['TG_GROUP', 'TG_GROUP_TITLE', 'TG_FEED'].forEach(function (k) { props.deleteProperty(k); });
    return tgSend_(chatId, 'Group ini telah diputuskan daripada Hub Rumah Tangga.');
  }
  TG_QUIET_ = true;   // balasan bot dalam group sudah memaklumkan perubahan
  return tgCommand_(chatId, who, text, true);
}

function tgCommand_(chatId, who2, text, inGroup) {
  AUTH_OK_ = true; CURRENT_WHO_ = who2;

  var cmd = text.match(/^\/(\w+)(?:@\w+)?\s*([\s\S]*)$/), c = cmd ? cmd[1].toLowerCase() : '', arg = cmd ? cmd[2].trim() : '';
  if (!cmd && /^beli\s+/i.test(text)) { c = 'beli'; arg = text.replace(/^beli\s+/i, ''); }
  if (!cmd && /^tugas\s+/i.test(text)) { c = 'tugas'; arg = text.replace(/^tugas\s+/i, ''); }
  if (!cmd && /^kerja\s+/i.test(text)) { c = 'kerja'; arg = text.replace(/^kerja\s+/i, ''); }

  if (c === 'start' || c === 'bantuan' || c === 'help') return tgSend_(chatId, 'Hai ' + who2 + '!\n\n' + TG_HELP_);
  if (c === 'km') return tgKm_(chatId, who2, arg);
  if (c === 'b' || c === 'belanja') return tgBelanja_(chatId, who2, arg, inGroup);
  if (c === 'resit') return tgResit_(chatId, who2, inGroup, arg, true);
  if (!cmd && !c && !inGroup) return TG_PHOTO_ ? tgResit_(chatId, who2, false, text, false) : tgBebas_(chatId, who2, text);
  if (c === 'hariini') { tgApi_('sendChatAction', { chat_id: chatId, action: 'upload_photo' }); return inGroup ? tgSendDigest_(chatId, '', true) : tgSendDigest_(chatId, who2); }
  if (c === 'beli') {
    var items = arg.split(/[,\n]+/).map(function (x) { return str_(x, 200); }).filter(Boolean);
    if (!items.length) return tgSend_(chatId, 'Contoh: /beli susu, roti, telur');
    var rb = dapurBeli(items.join(','));
    if (!rb.success) return tgSend_(chatId, 'Tidak dapat menyimpan: ' + rb.message);
    var res = rb.res, out = ['🛒 Senarai beli dikemas kini' + (inGroup ? ' oleh ' + who2 : '')];
    if (res.baru.length) out.push('Ditambah: ' + res.baru.join(', '));
    if (res.tanda.length) out.push('Ditanda habis: ' + res.tanda.join(', '));
    if (res.ada.length) out.push('Sudah dalam senarai: ' + res.ada.join(', '));
    return tgSend_(chatId, out.join('\n'));
  }
  if (c === 'senarai') return tgSenarai_(chatId);
  if (c === 'lauk') return tgLauk_(chatId);
  if (c === 'kerja' && inGroup) return tgSend_(chatId, 'Kerja ofis hanya dalam sembang peribadi dengan bot.');
  if (c === 'kerja' && !arg) return tgTugasan_(chatId, who2, 'kerja');
  if (c === 'tugas' || c === 'kerja') {
    var ofis = c === 'kerja';
    if (!arg) return tgSend_(chatId, 'Contoh: /tugas buang sampah esok\n/tugas mop lantai untuk isteri setiap sabtu');
    var p = tgsParse_(arg);
    if (!p.title) return tgSend_(chatId, 'Nama tugasan kosong. Contoh: /tugas mop lantai setiap sabtu');
    var sv = modSave('tugasan', { title: smartCase_(p.title), owner: p.owner || who2, category: ofis ? TGS_OFIS_ : 'Kerja rumah', due: p.due, repeat: p.repeat, every: p.every, days: p.days, status: 'pending' });
    if (!sv.success) return tgSend_(chatId, 'Tidak dapat menyimpan: ' + sv.message);
    var sv2 = modFindObj_('tugasan', sv.id) || {};
    var ul = p.repeat === 'Sekali' ? '' : p.repeat === 'Hari tertentu' ? ', setiap ' + p.days.split(',').map(function (d) { return TGS_HARI_[d]; }).join(' & ') :
      ', ' + (p.every ? 'setiap ' + p.every + ' ' + { Harian: 'hari', Mingguan: 'minggu', Bulanan: 'bulan', Tahunan: 'tahun' }[p.repeat] : p.repeat.toLowerCase());
    return tgSend_(chatId, (ofis ? '💼 Kerja ofis ditambah' : '✅ Tugasan ditambah') + (inGroup ? ' oleh ' + who2 : '') + ': ' + smartCase_(p.title) + ' (untuk ' + (p.owner || who2) + (sv2.turn ? ', giliran ' + sv2.turn : '') + ul + ')' +
      (sv2.due ? '\nTarikh: ' + fmt_(parseDateKey_(sv2.due), 'dd/MM/yyyy') : ''));
  }
  if (c === 'tugasan') return tgTugasan_(chatId, who2, inGroup ? 'group' : '');
  if (c === 'acara') return tgAcara_(chatId, who2, arg, inGroup);
  if (c === 'esok') return tgSenaraiAcara_(chatId, who2, inGroup, 1);
  if (c === 'minggu') return tgSenaraiAcara_(chatId, who2, inGroup, 7);
  if (inGroup && (c === 'sambung' || c === 'start')) return tgSend_(chatId, 'Group ini sudah disambungkan.');
  return tgSend_(chatId, 'Arahan tidak dikenali.\n\n' + TG_HELP_);
}

// "buang sampah esok" -> { title, due }
function tgParseDue_(s) {
  var today = todayKey_(), due = '', t = s;
  var m = t.match(/\s+(hari ini|harini|esok|lusa|(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?)$/i);
  if (m) {
    var w = m[1].toLowerCase();
    if (w === 'hari ini' || w === 'harini') due = today;
    else if (w === 'esok') due = addDays_(today, 1);
    else if (w === 'lusa') due = addDays_(today, 2);
    else {
      var y = m[4] ? (m[4].length === 2 ? '20' + m[4] : m[4]) : today.substring(0, 4);
      due = y + '-' + ('0' + m[3]).slice(-2) + '-' + ('0' + m[2]).slice(-2);
      if (!m[4] && due < today) due = (Number(y) + 1) + due.substring(4);
      try { parseDateKey_(due); } catch (e) { due = ''; }
    }
    t = t.substring(0, m.index);
  }
  return { title: t.trim(), due: due };
}

// Senarai Beli DapurKu, disusun ikut lorong pasar raya. Butang = masuk/keluar troli.
function tgSenaraiView_() {
  var list = dkBeli_(dkRows_());
  if (!list.length) return { text: '🛒 Senarai beli kosong. Semua barang ada.', kb: null };
  var lane = function (i) { var k = DK_LANES_.indexOf(i.lane); return k < 0 ? 2 : k; };
  list.sort(function (a, b) { return lane(a) - lane(b) || (a.cart === 'Ya') - (b.cart === 'Ya') || a.name.localeCompare(b.name); });
  var inCart = list.filter(function (i) { return i.cart === 'Ya'; }).length;
  var text = '🛒 Senarai beli: ' + list.length + ' barang, dalam troli ' + inCart + '/' + list.length +
    '.\nTekan barang untuk masuk atau keluar troli. Tekan "Selesai Beli" dalam app untuk rekod belanja.';
  var kb = list.slice(0, 40).map(function (x) {
    return [{ text: (x.cart === 'Ya' ? '☑️ ' : '☐ ') + x.name + (x.brand ? ' (' + x.brand + ')' : ''), callback_data: 'dc:' + x.id }];
  });
  return { text: text, kb: kb };
}
function tgSenarai_(chatId) { var v = tgSenaraiView_(); return tgSend_(chatId, v.text, v.kb); }

// mode: 'kerja' = kerja ofis sahaja, 'group' = tanpa kerja ofis, kosong = semua
function tgTugasView_(who, mode) {
  var today = todayKey_(), kerja = mode === 'kerja';
  var list = modRows_('tugasan').filter(function (r) {
    return r.status !== 'completed' && tgsFor_(r, who) && (kerja ? tgsOfis_(r) : mode !== 'group' || !tgsOfis_(r));
  }).sort(function (a, b) { return String(a.due || '9999').localeCompare(String(b.due || '9999')); });
  if (!list.length) return { text: kerja ? '✅ Tiada kerja ofis yang belum siap.' : '✅ Tiada tugasan belum siap.', kb: null };
  var kb = list.slice(0, 30).map(function (r) {
    var tag = '';
    if (r.due) { var d = diffDays_(today, r.due); tag = d < 0 ? ' (lewat)' : d === 0 ? ' (hari ini)' : d === 1 ? ' (esok)' : ' (' + fmt_(parseDateKey_(r.due), 'dd/MM') + ')'; }
    var b = [{ text: '☐ ' + (!kerja && tgsOfis_(r) ? '💼 ' : '') + r.title + tag + (r.owner === 'Bergilir' ? ' 🔄' : ''), callback_data: (kerja ? 'wd:' : 'td:') + r.id }];
    if (r.repeat && r.repeat !== 'Sekali') b.push({ text: '⏭', callback_data: (kerja ? 'wk:' : 'tk:') + r.id });
    return b;
  });
  if (kerja) {
    var lewat = list.filter(function (r) { return r.due && r.due < today; }).length, kini = list.filter(function (r) { return r.due === today; }).length;
    return { text: '💼 Kerja ofis belum siap: ' + list.length + (lewat ? ' · ' + lewat + ' lewat' : '') + (kini ? ' · ' + kini + ' hari ini' : '') + '\nTekan yang sudah siap:', kb: kb };
  }
  return { text: '✅ Tugasan anda (' + list.length + '). Tekan yang sudah siap:', kb: kb };
}
function tgTugasan_(chatId, who, mode) { var v = tgTugasView_(who, mode); return tgSend_(chatId, v.text, v.kb); }

// /km 45230 [nama], atau gambar meter dengan kapsyen /km
function tgKm_(chatId, who, arg) {
  var cars = modRows_('kereta');
  if (!cars.length) return tgSend_(chatId, 'Belum ada kenderaan. Daftar dalam app: Lagi > Kenderaan.');
  var numM = arg.match(/\d[\d,.]*/), num = numM ? numM[0].replace(/[,.]/g, '') : '';
  var name = arg.replace(/\d[\d,.]*\s*(km)?/i, '').trim().toLowerCase().replace(/\s+/g, '');
  var pick = name ? cars.filter(function (c) { return (c.name + c.plate).toLowerCase().replace(/\s+/g, '').indexOf(name) > -1; }) : cars;
  if (pick.length > 1) { var own = pick.filter(function (c) { return c.owner === who; }); if (own.length === 1) pick = own; }
  if (pick.length !== 1) return tgSend_(chatId, 'Kenderaan mana? Contoh: /km 45230 ' + cars[0].name + '\nKenderaan: ' +
    cars.map(function (c) { return c.name + (c.plate ? ' (' + c.plate + ')' : ''); }).join(', '));
  var car = pick[0];
  if (num) {
    var r = keretaKm(car.id, Number(num), todayKey_());
    return tgSend_(chatId, r.success ? '✅ Odometer ' + car.name + ': ' + kmFmt_(num) + ' km' : 'Gagal: ' + r.message);
  }
  if (!TG_PHOTO_ || !TG_PHOTO_.length) return tgSend_(chatId, 'Contoh: /km 45230, atau hantar gambar meter dengan kapsyen /km');
  try {
    var ph = TG_PHOTO_[TG_PHOTO_.length - 1], f = tgApi_('getFile', { file_id: ph.file_id });
    if (!f.ok) throw new Error(f.description || 'getFile');
    var blob = tgFetch_('/file/bot', '/' + f.result.file_path).getBlob();
    var cands = kmCandidates_(ocrImage_(Utilities.base64Encode(blob.getBytes()), 'image/jpeg'), car.odometer);
    if (!cands.length) return tgSend_(chatId, 'Nombor odometer tidak dapat dibaca. Taip: /km 45230');
    return tgApi_('sendMessage', { chat_id: chatId, text: '📷 ' + car.name + ': tekan bacaan odometer yang betul' + (car.odometer !== '' ? ' (sebelum ini ' + kmFmt_(car.odometer) + ' km)' : ''),
      reply_markup: { inline_keyboard: [cands.map(function (n) { return { text: kmFmt_(n) + ' km', callback_data: 'km:' + car.id + ':' + n }; })] } });
  } catch (e) {
    return tgSend_(chatId, 'Gambar tidak dapat dibaca. Hantar semula, atau taip: /km 45230');
  }
}

function tgCallback_(q) {
  var chat = q.message && q.message.chat, chatId = chat && chat.id, who = tgWhoOf_(q.from && q.from.id);
  var chatOk = chat && (chat.type === 'private' ? tgWhoOf_(chatId) === who : String(chatId) === prop_('TG_GROUP'));
  if (!who || !chatOk) return tgApi_('answerCallbackQuery', { callback_query_id: q.id, text: 'Tidak dibenarkan.' });
  AUTH_OK_ = true; CURRENT_WHO_ = who;
  var d = String(q.data || ''), note = '', view = null;
  if (d.indexOf('dc:') === 0) {
    var o = modFindObj_('dapur', d.substring(3));
    if (o) {
      var on = o.cart !== 'Ya';
      var r0 = dapurSet(o.id, { cart: on });
      note = r0.success ? (on ? '☑️ ' + o.name + ' dalam troli' : '↩️ ' + o.name + ' keluar troli') : 'Gagal: ' + r0.message;
    } else note = 'Barang sudah tiada dalam senarai.';
    view = tgSenaraiView_();
  } else if (d.indexOf('bc:') === 0 || d.indexOf('bx:') === 0) {
    var bp = d.split(':'), bt = modFindObj_('belanja', bp[1]);
    if (!bt) { note = 'Rekod tidak dijumpai'; view = { text: 'Rekod ini sudah tiada.', kb: [] }; }
    else if (bp[0] === 'bx') {
      var rd = modDelete('belanja', bp[1]);
      if (rd.success) { try { ntLupa_(bp[1]); } catch (eL2) { console.error('ntLupa', eL2); } }
      note = rd.success ? 'Dibatalkan' : 'Gagal';
      if (rd.success) view = { text: '🗑️ Dibatalkan: RM ' + Number(bt.amount).toFixed(2) + ' ' + (bt.note || ''), kb: [] };
    } else {
      var kc = modRows_('kategori').filter(function (k) { return k.kind !== 'Pendapatan' && ['Bil', 'Ansuran & Hutang', 'Simpanan', 'Pelarasan'].indexOf(k.name) < 0; })
        .sort(function (a, b) { return (Number(a.order) || 99) - (Number(b.order) || 99); })[Number(bp[2])];
      if (kc) {
        bt.category = kc.name;
        var rs2 = txnSave(bt);
        note = rs2.success ? 'Kategori: ' + kc.name : 'Gagal';
        if (rs2.success) view = { text: '✅ RM ' + Number(bt.amount).toFixed(2) + ' · ' + kc.name + (bt.note ? ' · ' + bt.note : ''), kb: tgKatButtons_(bt.id, kc.name) };
      }
    }
  } else if (/^r[ran]:/.test(d)) {
    var ck = 'rs:' + d.substring(3), cache = CacheService.getScriptCache(), pend = cache.get(ck);
    if (!pend) { note = 'Tamat tempoh'; view = { text: 'Butang ini sudah tamat tempoh. Hantar semula.', kb: [] }; }
    else if (d.indexOf('rn:') === 0) { cache.remove(ck); note = 'Dibatalkan'; view = { text: JSON.parse(pend).url ? '🧾 Dibatalkan (gambar kekal dalam Drive).' : 'Tidak direkod.', kb: [] }; }
    else if (d.indexOf('ra:') === 0) {
      var pa = JSON.parse(pend), ta = pa.sama && modFindObj_('belanja', pa.sama);
      if (!ta) note = 'Rekod itu sudah tiada. Pilih Rekod baharu.';
      else {
        ta.receipt = pa.url;
        var ra = txnSave(ta);
        note = ra.success ? 'Resit dilampirkan' : 'Gagal';
        if (ra.success) { cache.remove(ck); view = { text: '📎 Resit dilampirkan pada RM ' + Number(ta.amount).toFixed(2) + ' · ' + (ta.note || ta.category), kb: [] }; }
      }
    }
    else {
      var pr = JSON.parse(pend); cache.remove(ck);
      var rr = txnSave({ type: 'Perbelanjaan', amount: pr.total, category: pr.cat, note: pr.store || 'Resit', date: pr.date, account: defaultAccount_(pr.who || who), who: pr.who || who, receipt: pr.url });
      note = rr.success ? 'Direkod' : 'Gagal';
      if (rr.success) view = { text: '✅ RM ' + Number(pr.total).toFixed(2) + ' · ' + pr.cat + ' · ' + (pr.store || 'Resit') + '\nKategori salah? Tekan untuk tukar:', kb: tgKatButtons_(rr.id, pr.cat) };
    }
  } else if (/^n[bmpxlu]:/.test(d)) {
    if (chat.type !== 'private') note = 'Hanya dalam sembang peribadi.';
    else { var nh = ntButang_(d, who); note = nh.note; view = nh.view || null; }
  } else if (d.indexOf('km:') === 0) {
    var kp = d.split(':'), rk = keretaKm(kp[1], Number(kp[2]), todayKey_()), kc = modFindObj_('kereta', kp[1]);
    note = rk.success ? '✅ Odometer dikemas kini' : 'Gagal: ' + rk.message;
    if (rk.success) view = { text: '✅ Odometer ' + (kc ? kc.name : '') + ': ' + kmFmt_(kp[2]) + ' km (oleh ' + who + ')', kb: [] };
  } else if (/^[tw]d:/.test(d)) {
    var r = modDone('tugasan', d.substring(3), true, todayKey_());
    note = r.success ? '✅ ' + (d.charAt(0) === 'w' ? 'Kerja' : 'Tugasan') + ' ditanda siap' : 'Gagal: ' + r.message;
    view = tgTugasView_(who, d.charAt(0) === 'w' ? 'kerja' : chat.type === 'private' ? '' : 'group');
  } else if (d.indexOf('ao:') === 0 || d.indexOf('ax:') === 0) {
    var ap = d.split(':'), ac = CacheService.getScriptCache().get('ac:' + ap[1]);
    if (!ac) { note = 'Tamat tempoh'; view = { text: 'Butang ini sudah tamat tempoh. Ubah acara dalam app.', kb: [] }; }
    else {
      var ao = JSON.parse(ac);
      var rr3 = ap[0] === 'ax' ? deleteSharedEvent({ id: ao.id, cal: ao.cal, origDate: ao.date })
        : (function () {
            var ev3 = findEvent_(ao.id, ao.cal, ao.date); if (!ev3) return { success: false, message: 'Acara tidak dijumpai' };
            var tg3 = ap[2] === 'isteri' ? '[ISTERI]' : ap[2] === 'semua' ? '[SEMUA]' : '[SUAMI]';
            ev3.setDescription(tg3 + '\n' + String(ev3.getDescription() || '').replace(/\[(ISTERI|SUAMI|SEMUA|BOTH|I|S)\]\s*/gi, '').trim());
            return { success: true };
          })();
      note = rr3.success ? (ap[0] === 'ax' ? '🗑️ Dipadam' : 'Pemilik: ' + ({ suami: 'Suami', isteri: 'Isteri', semua: 'Bersama' })[ap[2]]) : 'Gagal: ' + rr3.message;
      if (rr3.success && ap[0] === 'ax') view = { text: '🗑️ Acara dipadam: ' + ao.title, kb: [] };
    }
  } else if (d.indexOf('lg:') === 0) {
    var lgr = laukGuna(d.substring(3));
    note = lgr.success ? (lgr.habis ? '✓ Bekas terakhir, ditanda habis' : '−1 · tinggal ' + lgr.portions + ' bekas') : 'Gagal: ' + lgr.message;
    if (lgr.success) { var L3 = modRows_('laukAnak').filter(function (o) { return o.status === 'Ada'; });
      view = { text: '🍼 ' + note + '. ' + L3.length + ' lauk anak dalam simpanan.', kb: laukKb_(L3) }; }
  } else if (d.indexOf('lh:') === 0) {
    var lr = laukStatus(d.substring(3), 'Habis');
    note = lr.success ? '✓ Ditanda habis' : 'Gagal: ' + lr.message;
    if (lr.success) { var L2 = modRows_('laukAnak').filter(function (o) { return o.status === 'Ada'; });
      view = { text: '🍼 Ditanda habis. Baki ' + L2.length + ' lauk anak dalam simpanan.', kb: laukKb_(L2) }; }
  } else if (/^[tw]k:/.test(d)) {
    var rk2 = tugasLangkau(d.substring(3));
    note = rk2.success ? '⏭ Dilangkau ke ' + fmt_(parseDateKey_(rk2.due), 'dd/MM') : 'Gagal: ' + rk2.message;
    view = tgTugasView_(who, d.charAt(0) === 'w' ? 'kerja' : chat.type === 'private' ? '' : 'group');
  }
  tgApi_('answerCallbackQuery', { callback_query_id: q.id, text: note || 'Dikemas kini' });
  if (view) tgApi_('editMessageText', { chat_id: chatId, message_id: q.message.message_id, text: view.text, reply_markup: { inline_keyboard: view.kb || [] } });
}

// ==========================================
// NOTIFIKASI BANK -> BELANJA
// ==========================================
// Telefon (MacroDroid di Android, Shortcuts di iPhone) menghantar teks notifikasi bank ke doPost (Code.gs) bersama
// kunci rahsia pemiliknya. Tiada data dipulangkan. Notifikasi yang jelas direkod terus dan dimaklumkan di Telegram dengan
// butang Batal; yang meragukan (lihat ntRagu_) hanya direkod selepas orang itu menekan butang dalam sembang peribadinya.
// Teks asal tidak disimpan, kecuali 70 aksara pertama notifikasi terakhir yang tiada jumlah RM (nombor ditutup). Mesej TAC/OTP dan promosi dibuang sebelum apa-apa disimpan.
// Script Properties (automatik): NOTIF_KEY_SUAMI / NOTIF_KEY_ISTERI, NOTIF_LAST_<siapa>, NOTIF_TUNGGU, NOTIF_TANYA_<siapa> ('1' = sentiasa tanya), NOTIF_AKAUN_<siapa>.
// Kad: K = kad kredit, D = kad debit, diikuti 4 digit akhir jika ada dalam teks (contoh 'K1234').
var NT_CFG_ = { name: 'Notifikasi_Bank', headers: ['ID', 'Masa', 'Oleh', 'Bank', 'Jenis', 'Jumlah', 'Nama', 'Kategori', 'Status', 'Akaun', 'Ke_Akaun', 'ID_Transaksi', 'Peranti', 'Cap', 'Pasangan', 'Kad'],
  numeric: [6], numFmt: { 6: '0.00' }, dateCols: [], prefix: 'nt_' };
var NT_BANK_ = {
  tng: { n: 'TNG eWallet', re: /\btng\b|touch ?['’]?n ?go/i },
  bankislam: { n: 'Bank Islam', re: /bank ?islam|\bbimb\b/i },
  maybank: { n: 'Maybank', re: /maybank|\bmae\b|\bm2u\b/i }
};
var NT_HAD_JAM_ = 60;   // had notifikasi sejam bagi setiap orang
var NT_HAD_AUTO_ = 500; // RM. Jumlah lebih besar sentiasa ditanya, termasuk jika pautan rahsia terdedah

var NT_KOD_RE_ = /(?:\b(?:tac|otp|pac|cvv|pin)\b|one[- ]?time (?:password|pin|code)|passcode|verification code|security code|kod (?:pengesahan|keselamatan))/i;
var NT_KELUAR_RE_ = /\b(?:paid|pay(?:ment)?|spent|purchased?|debited|deducted|charged|withdrawn?|withdrawal|transferred|transfer|sent|dibayar|bayaran|pembayaran|belian|pembelian|didebit(?:kan)?|ditolak|dipindahkan|pindahan|pemindahan|dihantar|pengeluaran|dikeluarkan|dibelanjakan)\b/i;
var NT_MASUK_RE_ = /\b(?:received|credited|refund(?:ed)?|deposited|diterima|menerima|terima wang|dikreditkan|bayaran balik|sent you|transferred (?:to )?you)\b/i;
var NT_GAGAL_RE_ = /\b(?:unsuccessful|failed|declined|rejected|cancelled|gagal|tidak berjaya|dibatalkan)\b|\bditolak\b(?!\s+(?:rm|myr|dari|daripada))/i;
var NT_LULUS_RE_ = /\b(?:approve|authori[sz]e|approval|kelulusan|luluskan|sahkan)\b/i;
var NT_JADI_RE_ = /\b(?:successful(?:ly)?|berjaya|completed|has been|have been|(?:was|were) (?:charged|debited|credited)|telah|you(?:'ve| have)?(?: just)? (?:paid|spent|sent|received|transferred))\b/i;
var NT_PROMO_RE_ = /\b(?:promo(?:si)?|voucher|baucar|cashback|pulangan tunai|menang|win|discount|diskaun|reward|ganjaran|offer|tawaran|up to|sehingga|as low as|serendah|min(?:imum)? spend|jimat|save|due|akan tiba|reminder|peringatan)\b/i;
var NT_DAPUR_RE_ = /mart\b|market|pasar|grocer|lotus|tesco|aeon|mydin|econsave|giant|speed ?mart|\bnsk\b|\bnks\b|jaya ?grocer|village|kk super|7.?eleven|segi fresh|\bhero\b|fresh|ayam|ikan|sayur|runcit|kedai/i;

function ntKunciNama_(who) { return 'NOTIF_KEY_' + who.toUpperCase(); }
function ntSiapa_(k) {
  k = String(k || '');
  if (!/^[a-f0-9]{48}$/.test(k)) return '';
  return PIN_WHO_.filter(function (w) { return prop_(ntKunciNama_(w)) === k; })[0] || '';
}

// Pengiraan tulen supaya boleh diuji. Pulangkan { abai: sebab } atau { jenis: 'belanja'|'masuk'|'reload'|'sendiri'|'tunai'|'kad'|'tanya', jumlah, nama, kad }
function ntHurai_(text, bank) {
  var t = String(text || '').replace(/[\u0000-\u001f\u007f\u00a0]+/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, '');
  t = t.replace(/[\u2018\u2019]/g, "'");
  if (t.length < 4) return { abai: 'mesej kosong. Dalam Shortcuts, isi satu baris sahaja: Key ialah t, nilainya Notification > Body' };
  var kod = NT_KOD_RE_.test(t);
  // Kod keselamatan: "TAC 123456" atau "123456 is your OTP". Peringatan seperti "never share your TAC" tidak mengandungi kod.
  if (kod && t.replace(/(?:RM|MYR)\s*[\d,]+(?:\.\d+)?/gi, ' ').match(/(?:^|\D)\d{4,8}(?!\d)/) && !NT_JADI_RE_.test(t)) return { abai: 'Mesej kod keselamatan' };
  if (kod && /(?:tac|otp|pac|cvv|pin|passcode|code|kod|password)\b[^.\d]{0,30}\d{3,8}(?!\d)|\b\d{4,8}\b[^.\d]{0,25}\b(?:tac|otp|pac|passcode|code|kod)\b/i.test(t.replace(/(?:RM|MYR)\s*[\d,]+(?:\.\d+)?/gi, ' '))) return { abai: 'Mesej kod keselamatan' };
  if (NT_GAGAL_RE_.test(t)) return { abai: 'Transaksi gagal atau dibatalkan' };
  if (NT_LULUS_RE_.test(t) && !NT_JADI_RE_.test(t)) return { abai: 'Permintaan kelulusan, belum berlaku' };

  // Jumlah: langkau baki, had dan caj yang turut disebut
  var re = /(?:RM|MYR)\s*(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/gi, m, jumlah = 0;
  while ((m = re.exec(t))) {
    var n = Number(m[1].replace(/,/g, '')), sebelum = t.substring(Math.max(0, m.index - 28), m.index);
    if (!(n > 0) || n > 1000000 || /(?:balance|\bbal\b|\bbaki\b|\blimit\b|\bhad\b|\bfee\b|\bcaj\b)[^.]*$/i.test(sebelum)) continue;
    jumlah = r2_(n); break;
  }
  if (!jumlah) return { abai: 'tiada jumlah RM dalam teks: "' + t.replace(/\d/g, '#').substring(0, 70) + '"' };

  var masuk = NT_MASUK_RE_.test(t), keluar = NT_KELUAR_RE_.test(t), jadi = NT_JADI_RE_.test(t);
  if (NT_PROMO_RE_.test(t) && !jadi && !/\b(?:debited|credited|received|didebitkan|dikreditkan|diterima)\b/i.test(t)) return { abai: 'Promosi atau peringatan' };

  var jenis = 'tanya';
  var sendiri = /\b(?:to|into|ke|kepada)\s+(?:your\s+)?own\b[^.]{0,20}\baccount\b|\b(?:ke|kepada)\s+akaun\s+(?:anda\s+)?sendiri\b/i.exec(t);
  if (sendiri) {
    var ak = /(\d{4})(?!\d)/.exec(t.substring(sendiri.index).replace(/\bref\b.*$/i, ''));
    return { jenis: 'sendiri', jumlah: jumlah, nama: 'Akaun sendiri' + (ak ? ' ' + ak[1] : ''), pasti: jadi, kad: '' };
  }
  var kad = ntKad_(t);
  // Bil kad kredit dibayar: pindahan dari bank ke kad, kerana belanjanya sudah direkod semasa kad digunakan
  if (ntBayarKad_(t)) {
    if (kad.charAt(0) !== 'K') kad = 'K';
    return { jenis: 'kad', jumlah: jumlah, nama: 'Kad kredit' + (kad.length > 1 ? ' ' + kad.slice(1) : ''), pasti: jadi && !masuk, kad: kad };
  }
  if (bank === 'tng' && /\breload|\btop[- ]?up|tambah nilai/i.test(t)) jenis = 'reload';
  else if (/\batm\b|cash withdrawal|pengeluaran tunai/i.test(t)) jenis = 'tunai';
  else if (masuk && !/\b(?:received by|diterima oleh)\b/i.test(t)) jenis = 'masuk';
  else if (keluar) jenis = 'belanja';
  return { jenis: jenis, jumlah: jumlah, nama: ntNama_(t, jenis), pasti: jadi || /\b(?:debited|credited|received|charged|didebitkan|dikreditkan|diterima|menerima)\b/i.test(t), kad: kad };
}
// Kad yang digunakan: 'K1234' (kredit), 'D1234' (debit) atau '' jika teks tidak menyebut kad.
// Maybank menulis "Maybank Debit Card Visa ending 1234" bagi debit, tetapi hanya nama produk, "... Visa Platinum ending 1234", bagi kredit.
function ntKad_(t) {
  var m = /\b(?:your|anda)\b([^.;]{0,60}?)\b(?:ending|berakhir)\b(?: (?:in|with|dengan))?[\s:*x.-]*(\d{4})(?!\d)/i.exec(t);
  var jenama = /\b(?:visa|master ?card|amex|american express)\b/i, kata = m ? m[1] : t;
  if (/\bdebit[- ]card\b|\bkad debit\b/i.test(kata)) return 'D' + (m ? m[2] : '');
  if (/\bcredit[- ]card\b|\bkad kredit\b/i.test(kata) || m && jenama.test(kata)) return 'K' + (m ? m[2] : '');
  return '';
}
function ntBayarKad_(t) {
  var kk = '(?:credit[- ]card|kad kredit|(?:visa|master ?card|amex|american express)\\b[^.;]{0,20}\\bending)';
  var guna = '(?:with|using|via|by|at|on|di|dengan|menggunakan|melalui|from|dari|daripada)';
  if (new RegExp('\\b' + guna + '\\s+(?:your\\s+|a\\s+)?(?:\\w+\\s+){0,4}?' + kk, 'i').test(t)) return false;   // kad itu cara bayaran, bukan penerima
  var re = new RegExp('\\b(?:paid|pay|payment|transferred|transfer|bayaran|pembayaran|pindahan|dibayar)\\b([^.;]{0,60}?)\\b(?:to|for|towards|ke|kepada|bagi|untuk)\\b([^.;]{0,40}?)\\b' + kk, 'i'), m = re.exec(t.replace(/\d\.\d/g, '0'));
  if (m) return !new RegExp('\\b' + guna + '\\b', 'i').test(m[2]);
  return /\bcredit[- ]card (?:bill )?payment\b(?![^.]*\b(?:at|to)\b)|\b(?:bayaran|pembayaran) (?:bil )?kad kredit\b(?![^.]*\b(?:di|kepada)\b)/i.test(t);
}

// Nama kedai atau pengirim: perkataan selepas "to / at / kepada / di", atau "from / daripada" bagi duit masuk
function ntNama_(t, jenis) {
  var s = t.replace(/(?:RM|MYR)\s*[\d,]+(?:\.\d+)?/gi, ' RM# ');
  // "... at NAMA KEDAI - CAWANGAN MY with your ... ending 1234": nama boleh mengandungi sempang dan berakhir dengan kod negara
  var k = /\sat\s+(.{2,60}?)\s+with your\b/i.exec(s);
  if (k && /[a-z].*[a-z]/i.test(k[1])) return str_(smartCase_(k[1].replace(/\s+MYS?$/, '').replace(/[x*]*\d{4,}/gi, '').replace(/\s+/g, ' ').trim()), 60);
  var henti = "(?=\\s+(?:on|pada|via|melalui|using|menggunakan|with|dengan|from|dari|daripada|to|kepada|was|is|has|have|telah|berjaya|successful(?:ly)?|completed|ref|rujukan|for|untuk|sebanyak|RM#|\\d{1,2}[\\/:.-]\\d)\\b|\\s+RM#|\\s*[,;!()|]|\\.(?:\\s|$)|\\s-\\s|$)";
  var kata = jenis === 'masuk' ? ['from', 'daripada', 'dari'] : ['kepada', 'merchant', 'at', 'to', 'di', '@'];
  for (var i = 0; i < kata.length; i++) {
    var re = new RegExp('(?:^|\\s)' + kata[i] + '[:\\s]\\s*(.{2,60}?)' + henti, 'gi'), m;
    while ((m = re.exec(s))) {
      var n = m[1].replace(/[x*]*\d{4,}/gi, '').replace(/\s+/g, ' ').replace(/^[\s'":*-]+|[\s'":*-]+$/g, '');
      if ((n.match(/[A-Za-z]/g) || []).length < 2 || /^(?:you|your|anda|akaun|account|acc|a\/c|a|the|view|check|semak|RM#|savings?|current|debit|credit)\b/i.test(n)) continue;
      return str_(smartCase_(n), 60);
    }
  }
  return '';
}

// Akaun Hub Rumah yang sepadan dengan bank. Kosong jika tiada, supaya mesej boleh memberitahu akaun mana digunakan.
// kad = 'K....' memilih akaun Kad kredit sahaja, supaya belanja kad tidak masuk ke akaun bank tanpa disedari.
function ntAkaun_(who, bank, kad) {
  kad = String(kad || '');
  var b = NT_BANK_[bank], kredit = kad.charAt(0) === 'K', no = kad.slice(1);
  var l = modRows_('akaun').filter(function (a) { return a.owner === who && a.kind !== 'Simpanan' && (a.kind === 'Kad kredit') === kredit; });
  if (no) {
    var ing = ntIngat_(who)['kad:' + no], ada = l.filter(function (a) { return a.id === ing; })[0] ||
      l.filter(function (a) { return new RegExp('(?:^|\\D)' + no + '(?!\\d)').test(a.name); })[0];   // nama akaun mengandungi 4 digit kad
    if (ada) return ada.id;
  }
  var pilih = b ? l.filter(function (a) { return b.re.test(a.name); }) : [];
  if (kredit) return pilih.length === 1 ? pilih[0].id : '';   // lebih daripada satu kad: tanya sekali, kemudian diingat
  return (pilih.filter(function (a) { return a.isDefault === 'Ya'; })[0] || pilih[0] || {}).id || '';
}
function ntKurangKad_(o) { return o.kad.charAt(0) === 'K' && !o.akaun && !ntPindah_(o); }
function ntKategori_(nama) {
  if (!nama) return tgTekaKat_('') === 'Dapur' ? 'Lain-lain' : tgTekaKat_('');
  var c = tgTekaKat_(nama);
  if (c !== 'Dapur' || NT_DAPUR_RE_.test(nama)) return c;
  // 'Dapur' ialah tekaan lalai resit; bagi notifikasi ia hanya digunakan jika kedai itu memang pernah direkod begitu
  var n = nama.toLowerCase(), ada = modRows_('belanja').some(function (t) { return t.category === 'Dapur' && String(t.note || '').toLowerCase().trim() === n; });
  return ada || !modRows_('kategori').some(function (k) { return k.name === 'Lain-lain'; }) ? c : 'Lain-lain';
}

function ntObj_(r) {
  var o = {};
  ['id', 'masa', 'who', 'bank', 'jenis', 'jumlah', 'nama', 'kat', 'status', 'akaun', 'ke', 'txn', 'peranti', 'cap', 'pasangan', 'kad'].forEach(function (k, i) {
    o[k] = k === 'jumlah' ? Number(r[i]) || 0 : k === 'masa' && r[i] instanceof Date ? fmt_(r[i], 'yyyy-MM-dd HH:mm:ss') : String(r[i] == null ? '' : r[i]);
  });
  return o;
}
function ntBaris_(o) { return [o.id, o.masa, o.who, o.bank, o.jenis, o.jumlah, o.nama, o.kat, o.status, o.akaun, o.ke, o.txn, o.peranti, o.cap, o.pasangan, o.kad]; }
function ntCari_(id) { return readRows_(NT_CFG_).map(ntObj_).filter(function (o) { return o.id === String(id); })[0] || null; }
function ntTulis_(o) { var sh = getSheet_(NT_CFG_), row = findRow_(sh, o.id); if (row) writeRow_(sh, row, ntBaris_(o), NT_CFG_); }
function ntUmurSaat_(o) {
  var m = String(o.masa).match(/^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2}):(\d{2})$/); if (!m) return Infinity;
  var d = parseDateKey_(m[1]); d.setHours(+m[2], +m[3], +m[4]);
  return (Date.now() - d.getTime()) / 1000;
}
function ntCatat_(who, teks) { props_().setProperty('NOTIF_LAST_' + who.toUpperCase(), fmt_(new Date(), 'dd/MM HH:mm') + '|' + teks); }

// Dipanggil oleh doPost selepas kunci disahkan
function ntTerima_(who, bank, peranti, text) {
  if (!NT_BANK_[bank]) bank = Object.keys(NT_BANK_).filter(function (k) { return NT_BANK_[k].re.test(text); })[0] || '';
  var label = bank ? NT_BANK_[bank].n : 'Bank';
  var cache = CacheService.getScriptCache(), hk = 'nt_n:' + who + ':' + fmt_(new Date(), 'yyyyMMddHH'), n = Number(cache.get(hk)) || 0;
  if (n >= NT_HAD_JAM_) { ntCatat_(who, 'Terlalu banyak notifikasi dalam sejam. Selebihnya diabaikan.'); return; }
  cache.put(hk, String(n + 1), 3700);

  var h = ntHurai_(text, bank);
  if (h.abai) { ntCatat_(who, label + ': diabaikan (' + h.abai + ')'); return; }

  var akaun = ntAkaun_(who, bank, h.jenis === 'kad' ? '' : h.kad), cap = sha_(String(text).replace(/\s+/g, ' ').trim().toLowerCase()).substring(0, 16);
  var o = { id: newId_('nt_'), masa: fmt_(new Date(), 'yyyy-MM-dd HH:mm:ss'), who: who, bank: bank, jenis: h.jenis, jumlah: h.jumlah, nama: h.nama,
            kat: ntKategori_(h.nama), status: 'hantar', akaun: akaun, ke: '', txn: '', peranti: peranti, cap: cap, pasangan: '', kad: h.kad };
  if (h.jenis === 'reload') { o.ke = akaun; o.akaun = ''; }
  if (h.jenis === 'sendiri') {
    var ing = /\d{4}$/.test(h.nama) ? ntIngat_(who)[bank + ':' + h.nama.slice(-4)] : '';
    o.ke = ing && modFindObj_('akaun', ing) ? ing : '';
  }
  if (h.jenis === 'tunai') o.ke = (modRows_('akaun').filter(function (a) { return a.owner === who && a.kind === 'Tunai'; })[0] || {}).id || '';
  if (h.jenis === 'kad') {   // jika kad bank ini tidak dijumpai, guna satu-satunya kad kredit yang ada
    var semua = modRows_('akaun').filter(function (a) { return a.owner === who && a.kind === 'Kad kredit'; });
    o.ke = ntAkaun_(who, bank, h.kad) || (semua.length === 1 ? semua[0].id : '');
  }
  // Bank lain membayar TNG: itu tambah nilai, bukan belanja
  if (h.jenis === 'belanja' && bank !== 'tng' && NT_BANK_.tng.re.test(h.nama)) { o.jenis = 'reload'; o.ke = ntAkaun_(who, 'tng'); }

  var kembar = false, ulang = withLock_(20000, function () {
    var rows = readRows_(NT_CFG_).slice(-40).map(ntObj_).filter(function (x) { return x.who === who && x.jumlah === o.jumlah && ntUmurSaat_(x) < 900; });
    // Notifikasi sama daripada telefon kedua, atau dihantar dua kali oleh telefon yang sama
    if (rows.some(function (x) { return x.bank === bank && x.peranti !== peranti && x.jenis === o.jenis && x.kad === o.kad && !rows.some(function (y) { return y.id !== x.id && y.bank === bank && y.peranti === peranti && y.jenis === o.jenis; }) ||
                                        x.cap === cap && x.peranti === peranti && ntUmurSaat_(x) < 20; })) return true;
    kembar = rows.some(function (x) { return x.bank === bank && x.jenis === o.jenis && x.nama === o.nama && x.kad === o.kad; });
    // Bank pembayar dan bank kad sama-sama memaklumkan bayaran bil kad yang sama
    if (o.jenis === 'kad' && rows.some(function (x) { return x.jenis === 'kad' && x.bank !== bank && x.status !== 'abai'; })) o.status = 'gabung';
    // Keluar dari satu akaun dan masuk ke akaun lain dalam masa 15 minit: mungkin pindahan sendiri
    var arah = function (x) { return x.jenis === 'masuk' || x.jenis === 'reload' && x.bank === 'tng' ? 1 : x.jenis === 'tanya' || x.jenis === 'tunai' ? 0 : -1; };
    var p = rows.filter(function (x) { return x.bank !== bank && !x.pasangan && !NT_BAYAR_RE_.test(x.ke) && x.status !== 'gabung' && x.status !== 'abai' && x.jenis !== 'tunai' && arah(x) * arah(o) === -1 &&
      !(x.kad && o.jenis === 'masuk' || o.kad && x.jenis === 'masuk') && x.jenis !== 'kad' && o.jenis !== 'kad'; }).pop();   // belanja kad di kedai bukan pindahan ke akaun lain
    if (p && p.txn && (p.jenis === 'reload' || p.jenis === 'sendiri') && arah(o) === 1 && p.ke === akaun) o.status = 'gabung';   // sebelah lagi sudah direkod sebagai pindahan
    else if (p) {
      o.pasangan = p.id;
      var dari = arah(o) === 1 ? p : o, ke = arah(o) === 1 ? o : p;
      o.akaun = dari.akaun; o.ke = ke === o ? akaun : (ke.jenis === 'reload' ? ke.ke : ke.akaun);
    }
    var sh = getSheet_(NT_CFG_);
    if (sh.getLastRow() > 401) sh.deleteRows(2, 200);
    appendRow_(NT_CFG_, ntBaris_(o));
    return false;
  });
  if (ulang) { ntCatat_(who, label + ' RM ' + o.jumlah.toFixed(2) + ': sama dengan notifikasi sebelumnya, tidak ditanya lagi'); return; }
  var rm = label + ' RM ' + o.jumlah.toFixed(2);
  if (o.status === 'gabung') { ntCatat_(who, rm + ': sebahagian daripada pindahan yang sudah direkod'); return; }
  o.sebab = prop_('NOTIF_TANYA_' + who.toUpperCase()) === '1' ? 'tetapan' : !h.pasti ? 'Teks kurang jelas' : kembar ? 'Sama seperti transaksi beberapa minit lepas' : ntRagu_(o);
  if (!o.sebab && ntAuto_(o)) { ntCatat_(who, rm + ': direkod terus'); return; }
  ntCatat_(who, rm + ': ditanya di Telegram');
  if (!ntHantar_(o)) props_().setProperty('NOTIF_TUNGGU', '1');
}

// Sebab untuk bertanya dahulu, atau '' jika cukup jelas untuk direkod terus
function ntRagu_(o) {
  if (!prop_('TG_CHAT_' + o.who.toUpperCase())) return 'Telegram belum disambung';
  if (o.jumlah > NT_HAD_AUTO_) return 'Jumlah melebihi RM ' + NT_HAD_AUTO_;
  if (o.pasangan) {   // TNG sudah memaklumkan tambah nilai, kemudian bank memaklumkan bayaran kepada TNG (atau sebaliknya)
    var p = ntCari_(o.pasangan);
    return p && (p.jenis === 'reload' && o.jenis === 'reload' || p.jenis === 'sendiri' || o.jenis === 'sendiri') && ntBolehPindah_(o) ? '' : 'Mungkin pindahan antara akaun sendiri';
  }
  if (ntPindah_(o)) return !ntBolehPindah_(o) ? 'Akaun tidak lengkap' : ntSama_(o) ? 'Sudah ada rekod yang sama' : '';
  if (o.jenis !== 'belanja' && o.jenis !== 'masuk') return 'Jenis transaksi tidak jelas';
  if (ntKurangKad_(o)) return 'Akaun kad kredit belum dipilih';
  if (!o.akaun) return 'Tiada akaun yang sepadan dengan bank ini';
  if (!o.nama) return 'Nama tidak dapat dibaca';
  if (ntSama_(o)) return 'Sudah ada rekod yang sama';
  if (o.jenis === 'masuk') return modRows_('sumberGaji').some(function (g) { return g.active !== 'Tidak' && r2_(g.amount) === o.jumlah; }) ? 'Mungkin gaji yang direkod automatik' : '';
  var c = ntCalon_(o), belum = c.filter(function (x) { return !x.sudah; });
  return belum.length ? 'Mungkin bayaran ' + (belum[0].s > 1 ? belum[0].nama : 'bil') : c.length ? c[0].nama + ' sudah ditanda dibayar' : '';
}
// Bil atau ansuran yang mungkin dibayar oleh transaksi ini, paling sepadan dahulu. Menandanya dibayar juga mencipta belanja,
// jadi transaksi itu tidak boleh direkod sebagai belanja biasa sekali lagi.
var NT_BAYAR_RE_ = /^(?:BIL|HUTANG):/;   // o.ke bagi notifikasi yang ditanda sebagai bayaran bil: keadaan sebelum bayaran, untuk Batal
var NT_ALIAS_ = [/\btnb\b|tenaga nasional|mytnb/i, /air selangor|syabas/i, /unifi|telekom malaysia|\btm\b/i, /celcom|\bdigi\b/i, /maxis|hotlink/i,
                 /indah water|\biwk\b/i, /astro/i, /u ?mobile/i, /\bptptn\b|perbadanan tabung pendidikan/i];
function ntCalon_(o) {
  if (o.jenis !== 'belanja' && o.jenis !== 'tanya' || ntPindah_(o)) return [];
  var n = o.nama.toLowerCase().trim(), ing = ntBilIngat_(o.who)[n] || '', hari = o.masa.substring(0, 10), out = [];
  var nama = function (tajuk) {
    var t = String(tajuk || '').toLowerCase().trim();
    return t.length >= 3 && (' ' + n + ' ').indexOf(' ' + t + ' ') > -1 || n.length >= 3 && (' ' + t + ' ').indexOf(' ' + n + ' ') > -1 ||
           NT_ALIAS_.some(function (re) { return re.test(n) && re.test(t); });
  };
  var markah = function (id, tajuk, amt) { return (ing === id ? 8 : 0) + (nama(tajuk) ? 4 : 0) + (Number(amt) > 0 && r2_(amt) === o.jumlah ? 2 : 0); };
  var bil = modRows_('bil').filter(function (b) { return b.active !== 'Dihentikan'; });
  bil.forEach(function (b) { var m = markah(b.id, b.title, b.amount); if (m) out.push({ id: b.id, s: m, nama: 'bil ' + b.title, due: b.due || '', nilai: Number(b.amount) || 0 }); });
  modRows_('hutang').forEach(function (h) {
    if (h.balance !== '' && !(Number(h.balance) > 0)) return;
    var m = markah(h.id, h.title, h.monthly); if (m) out.push({ id: h.id, s: m, nama: 'ansuran ' + h.title, due: h.dueDate || '', nilai: Number(h.monthly) || 0 });
  });
  if (out.some(function (x) { return x.s >= 4; })) out = out.filter(function (x) { return x.s >= 4; });   // nama sepadan: abaikan yang hanya sama jumlah
  // Syarikat utiliti tetapi tiada bil yang sepadan: tawarkan bil yang hampir tiba. '-' = pengguna sudah memilih belanja biasa.
  if (!out.length && o.kat === 'Bil' && ing !== '-') {
    bil.forEach(function (b) { if (b.due && b.due <= addDays_(hari, 35)) out.push({ id: b.id, s: 1, nama: 'bil ' + b.title, due: b.due, nilai: Number(b.amount) || 0 }); });
  }
  out.forEach(function (x) { x.sudah = ntSudahBayar_(x.id, x.due, hari); });
  if (out.length && out[0].s === 1) out = out.filter(function (x) { return !x.sudah; });
  return out.sort(function (a, b) { return b.s - a.s || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0); }).slice(0, 4);
}
// Tarikh bayaran yang sudah direkod untuk kitaran ini, atau ''. Dalam 3 hari: bayaran yang sama. Lebih lama (hingga 20 hari):
// sama hanya jika tarikh akhir seterusnya masih jauh, supaya bayaran lewat tidak menghalang bil berikutnya.
function ntSudahBayar_(id, due, hari) {
  var dari = addDays_(hari, due && due <= addDays_(hari, 10) ? -3 : -20);
  var t = modRows_('belanja').filter(function (t) { return NT_BAYAR_RE_.test(t.ref || '') && t.ref.split(':')[1] === String(id) && t.date >= dari && t.date <= addDays_(hari, 1); }).pop();
  return t ? t.date : '';
}
// Nama dalam notifikasi -> bil yang dipilih kali pertama. Diingat bagi setiap orang.
function ntBilIngat_(who) { try { return JSON.parse(prop_('NOTIF_BIL_' + who.toUpperCase()) || '{}') || {}; } catch (e) { return {}; } }
function ntBilIngatSet_(o, id) {
  var n = o.nama.toLowerCase().trim(); if (!n) return;
  var p = ntBilIngat_(o.who), k;
  delete p[n]; if (id) p[n] = id;
  while ((k = Object.keys(p)).length > 60) delete p[k[0]];
  props_().setProperty('NOTIF_BIL_' + o.who.toUpperCase(), JSON.stringify(p));
}
function ntBayar_(o, id) {
  var hutang = modFindObj_('hutang', id), bil = hutang ? null : modFindObj_('bil', id), x = hutang || bil;
  if (!x) return { note: 'Bil itu sudah tiada', view: ntPaparan_(o) };
  if (ntKurangKad_(o) && !(o.akaun = ntAkaun_(o.who, o.bank, o.kad))) return { note: 'Pilih akaun kad kredit dahulu', view: ntPaparan_(o) };
  var sudah = ntSudahBayar_(id, (hutang ? x.dueDate : x.due) || '', o.masa.substring(0, 10));
  if (sudah) return { note: 'Sudah ditanda dibayar pada ' + fmt_(parseDateKey_(sudah), 'dd/MM'), view: ntPaparan_(o) };
  var acc = ntAkaunGuna_(o), r = hutang ? hutangPaid(id, o.masa.substring(0, 10), o.jumlah, acc) : billPaid(id, o.masa.substring(0, 10), o.who, o.jumlah, acc);
  if (!r.success) return { note: str_('Gagal: ' + r.message, 180) };
  o.ke = hutang ? ['HUTANG', id, hutang.lastPaid || '', hutang.balance, r.balance].join(':') : ['BIL', id, bil.due || '', r.next || ''].join(':');
  o.status = 'direkod'; o.txn = r.id; ntTulis_(o);
  // Kod notifikasi, supaya notifikasi lain tidak menganggap rekod ini dibuat secara manual
  var t = modFindObj_('belanja', r.id), row = t && findRow_(getSheet_(modCfg_('belanja')), r.id);
  if (row) { t.tel = o.id.replace(/[^a-z0-9]/g, ''); modWriteObj_('belanja', row, t); }
  ntBilIngatSet_(o, id);
  var an = ntNamaAkaun_(acc);
  return { note: 'Ditanda dibayar', view: { text: '✅ ' + (hutang ? 'Ansuran ' : 'Bil ') + x.title + ' dibayar\nRM ' + o.jumlah.toFixed(2) + (an ? ' · ' + an : '') +
    (hutang ? (r.balance !== '' ? '\nBaki hutang: RM ' + Number(r.balance).toFixed(2) : '') : r.next ? '\nTarikh akhir seterusnya: ' + fmt_(parseDateKey_(r.next), 'dd/MM/yyyy') : ''),
    kb: [[{ text: '↩️ Batal', callback_data: 'nu:' + o.id }]] } };
}
// Batal bayaran bil: padam belanja dan pulangkan tarikh akhir / baki, kecuali jika ia sudah diubah selepas itu
function ntBatalBayar_(o) {
  if (o.status !== 'direkod' || !NT_BAYAR_RE_.test(o.ke)) return { note: 'Tiada bayaran untuk dibatalkan' };
  var k = o.ke.split(':'), key = k[0] === 'BIL' ? 'bil' : 'hutang', x = modFindObj_(key, k[1]), row = x && findRow_(getSheet_(modCfg_(key)), k[1]), pulih = false;
  if (o.txn && modFindObj_('belanja', o.txn)) { var d = modDelete('belanja', o.txn); if (!d.success) return { note: str_('Gagal: ' + d.message, 180) }; }
  if (row && key === 'bil' && String(x.due || '') === k[3]) { x.due = k[2]; pulih = true; }
  if (row && key === 'hutang' && String(x.balance) === k[4]) { x.balance = k[3] === '' ? '' : Number(k[3]); x.lastPaid = k[2]; pulih = true; }
  if (pulih) modWriteObj_(key, row, x);
  ntBilIngatSet_(o, '');
  o.status = 'menunggu'; o.txn = ''; o.ke = ''; ntTulis_(o);
  var v = ntPaparan_(o);
  v.text = '↩️ Bayaran dibatalkan.' + (pulih || !x ? '' : ' Semak ' + (key === 'bil' ? 'tarikh akhir bil ' : 'baki ') + x.title + ' dalam app.') + '\n\n' + v.text;
  return { note: 'Dibatalkan', view: v };
}
// Rekod yang dibuat dengan cara lain (sendiri, resit, bil, auto-debit, gaji). Rekod daripada notifikasi lain tidak dikira.
function ntSama_(o) {
  var hari = o.masa.substring(0, 10), dari = addDays_(hari, -2), pindah = ntPindah_(o);
  var ty = o.jenis === 'masuk' ? 'Pendapatan' : pindah ? 'Pindahan' : 'Perbelanjaan';
  return modRows_('belanja').filter(function (t) { return !/^nt\d/.test(t.tel || '') && txType_(t) === ty && r2_(t.amount) === o.jumlah && t.date >= dari && t.date <= hari && (!t.who || t.who === o.who); }).pop() || null;
}
// Rekod terus, kemudian maklumkan dengan butang Batal / tukar kategori. false = tidak direkod, tanya seperti biasa
function ntAuto_(o) {
  var pindah = ntPindah_(o), h = null;
  AUTH_OK_ = true; CURRENT_WHO_ = o.who;
  try { h = ntButang_((pindah ? 'np:' : o.jenis === 'masuk' ? 'nm:' : 'nb:') + o.id, o.who); }
  catch (e) { console.error('ntAuto', tapisRahsia_(e && e.message || e)); }
  finally { AUTH_OK_ = false; CURRENT_WHO_ = ''; }
  var x = ntCari_(o.id);
  if (!x || x.status !== 'direkod') return false;
  var ok = false;
  try { ok = !!(h && h.view) && tgSend_(prop_('TG_CHAT_' + o.who.toUpperCase()), '🔔 Direkod terus\n' + h.view.text, h.view.kb).ok; } catch (e2) {}
  if (!ok) { withLock_(10000, function () { x.status = 'maklum'; ntTulis_(x); }); props_().setProperty('NOTIF_TUNGGU', '1'); }
  return true;
}

function ntNamaAkaun_(id) { return id ? (modFindObj_('akaun', id) || {}).name || '' : ''; }
function ntAkaunGuna_(o) { return o.akaun && modFindObj_('akaun', o.akaun) ? o.akaun : defaultAccount_(o.who); }
function ntPindah_(o) { return !!(o.pasangan || o.jenis === 'reload' || o.jenis === 'tunai' || o.jenis === 'sendiri' || o.jenis === 'kad'); }
// "Akaun sendiri 8007" -> akaun Hub Rumah yang dipilih kali pertama. Diingat bagi setiap orang dan bank.
function ntIngat_(who) { try { return JSON.parse(prop_('NOTIF_AKAUN_' + who.toUpperCase()) || '{}') || {}; } catch (e) { return {}; } }
function ntIngatSet_(o, id) {
  var k = o.jenis === 'sendiri' ? (/\d{4}$/.test(o.nama) ? o.bank + ':' + o.nama.slice(-4) : '') : o.kad.charAt(0) === 'K' && o.kad.length > 1 ? 'kad:' + o.kad.slice(1) : '', p = ntIngat_(o.who);
  if (!k || !id && !p[k]) return;
  if (id) p[k] = id; else delete p[k];
  props_().setProperty('NOTIF_AKAUN_' + o.who.toUpperCase(), JSON.stringify(p));
}
// Rekod pindahan atau belanja kad dibatalkan: tanya semula akaun yang diingat pada kali seterusnya
function ntLupa_(txn) { readRows_(NT_CFG_).slice(-200).map(ntObj_).forEach(function (o) { if (o.txn === String(txn) && (o.jenis === 'sendiri' || o.kad)) ntIngatSet_(o, ''); }); }
function ntBolehPindah_(o) { return !!(o.akaun && o.ke && o.akaun !== o.ke); }

function ntPaparan_(o) {
  var label = o.bank ? NT_BANK_[o.bank].n : 'Bank', L = [], kb = [], b = function (t, a) { return { text: t, callback_data: a + ':' + o.id }; };
  var pindah = ntPindah_(o);
  var tajuk = pindah ? (o.jenis === 'tunai' ? 'Pengeluaran tunai' : o.jenis === 'sendiri' ? 'Pindahan ke akaun sendiri' : o.jenis === 'kad' ? 'Bayaran kad kredit' : o.pasangan ? 'Pindahan sendiri?' : 'Tambah nilai TNG') : o.jenis === 'masuk' ? 'Duit masuk' : o.jenis === 'belanja' ? 'Belanja' : 'Transaksi';
  L.push('🔔 ' + label + ' · ' + tajuk, 'RM ' + o.jumlah.toFixed(2) + (o.nama ? ' · ' + o.nama : '') + (o.jenis === 'belanja' && !pindah ? ' · ' + o.kat : ''));
  if (pindah) {
    // Sumber tambah nilai tidak disebut dalam notifikasi TNG: tawarkan akaun bank yang ada
    if (ntBolehPindah_(o)) {
      L.push(ntNamaAkaun_(o.akaun) + ' ke ' + ntNamaAkaun_(o.ke));
      kb.push([b('✅ Rekod pindahan', 'np')]);
    } else if (o.jenis === 'sendiri') {
      var dst = ntSumber_(o);
      L.push(dst.length ? 'Ke akaun mana? Pilihan ini diingat.' : 'Akaun destinasi belum ada dalam Hub Rumah. Tambah dalam Bajet > Akaun, atau tekan Abaikan.');
      dst.forEach(function (a, i) { kb.push([{ text: 'Ke ' + a.name, callback_data: 'np:' + o.id + ':' + i }]); });
    } else if (o.jenis === 'kad' && o.akaun) {
      var kd = ntSumber_(o);
      L.push(kd.length ? 'Kad yang mana?' : NT_TIADA_KAD_);
      kd.forEach(function (a, i) { kb.push([{ text: 'Ke ' + a.name, callback_data: 'np:' + o.id + ':' + i }]); });
      if (!kd.length) kb.push([b('Sudah ditambah, rekod', 'np')]);
    } else if (o.jenis === 'reload' && o.ke) {
      var src = ntSumber_(o);
      L.push(src.length ? 'Tambah nilai dari akaun mana?' : 'Tiada akaun bank untuk dipilih. Tambah dalam Bajet > Akaun.');
      src.forEach(function (a, i) { kb.push([{ text: 'Dari ' + a.name, callback_data: 'np:' + o.id + ':' + i }]); });
    } else L.push(o.jenis === 'kad' ? 'Akaun bank untuk ' + label + ' belum ada dalam Hub Rumah.' : o.jenis === 'tunai' ? 'Tiada akaun Tunai dalam Hub Rumah.' : 'Akaun TNG belum ada dalam Hub Rumah.');
    kb.push([b(o.pasangan && o.jenis === 'masuk' ? 'Duit masuk' : 'Belanja', o.pasangan && o.jenis === 'masuk' ? 'nm' : 'nb'), b('Abaikan', 'nx')]);
  } else {
    var perluKad = ntKurangKad_(o), kk = perluKad ? ntSumber_(o) : [];
    if (perluKad) L.push(kk.length ? 'Dibayar dengan kad kredit' + (o.kad.length > 1 ? ' ' + o.kad.slice(1) : '') + '. Akaun yang mana?' + (o.kad.length > 1 ? ' Pilihan ini diingat.' : '') : NT_TIADA_KAD_);
    else L.push('Akaun: ' + (ntNamaAkaun_(ntAkaunGuna_(o)) || 'tiada'));
    var calon = ntCalon_(o);
    calon.forEach(function (x) {
      var N = x.nama.charAt(0).toUpperCase() + x.nama.substring(1);
      if (x.sudah) { L.push('⚠️ ' + N + ' sudah ditanda dibayar pada ' + fmt_(parseDateKey_(x.sudah), 'dd/MM') + '. Tekan Abaikan jika sama.'); return; }
      L.push('🧾 ' + N + (x.nilai ? ' · RM ' + x.nilai.toFixed(2) : '') + (x.due ? ' · akhir ' + fmt_(parseDateKey_(x.due), 'dd/MM') : ''));
      kb.push([{ text: '🧾 Ya, ' + str_(x.nama, 34) + ' dibayar', callback_data: 'nl:' + o.id + ':' + x.id }]);
    });
    if (kk.length) {
      kk.forEach(function (a, i) { kb.push([{ text: a.name, callback_data: 'nb:' + o.id + ':' + i }]); });
      kb.push([b('Abaikan', 'nx')]);
    } else if (o.jenis === 'masuk') kb.push([b('✅ Rekod duit masuk', 'nm')], [b('Ini belanja', 'nb'), b('Abaikan', 'nx')]);
    else if (o.jenis === 'belanja') kb.push([b(calon.length ? 'Bukan bil, rekod belanja' : '✅ Rekod belanja', 'nb')], [b('Ini duit masuk', 'nm'), b('Abaikan', 'nx')]);
    else kb.push([b('Belanja', 'nb'), b('Duit masuk', 'nm')], [b('Abaikan', 'nx')]);
  }
  // Mungkin sudah direkod sendiri, melalui resit, auto-debit atau gaji automatik
  var sama = ntSama_(o);
  if (sama && NT_BAYAR_RE_.test(sama.ref || '') && (calon || []).some(function (x) { return x.sudah; })) sama = null;   // sudah diberitahu di atas
  if (sama) L.push('⚠️ Sudah ada rekod RM ' + o.jumlah.toFixed(2) + ' pada ' + fmt_(parseDateKey_(sama.date), 'dd/MM') + ': ' + (sama.note || sama.category) + '. Tekan Abaikan jika sama.');
  else if (o.sebab && o.sebab !== 'tetapan' && o.sebab !== 'Akaun tidak lengkap' && !ntKurangKad_(o) && !/sudah ditanda dibayar$/.test(o.sebab)) L.push('Ditanya kerana: ' + o.sebab + '.');
  return { text: L.join('\n'), kb: kb };
}
var NT_TIADA_KAD_ = 'Akaun kad kredit belum ada dalam Hub Rumah. Tambah dalam Bajet > Akaun dengan jenis Kad kredit dan nama bank itu, kemudian tekan butang di bawah.';
function ntSumber_(o) {
  if (o.jenis === 'kad' || ntKurangKad_(o)) return modRows_('akaun').filter(function (a) { return a.owner === o.who && a.kind === 'Kad kredit'; }).slice(0, 8);
  if (o.jenis === 'sendiri') return modRows_('akaun').filter(function (a) { return a.owner === o.who && a.id !== o.akaun && a.kind !== 'Tunai'; }).slice(0, 8);
  return modRows_('akaun').filter(function (a) { return a.owner === o.who && a.id !== o.ke && (a.kind === 'Bank' || a.kind === 'Kad kredit'); }).slice(0, 6);
}

// Hanya ke sembang peribadi, tidak pernah ke group
function ntHantar_(o) {
  try {
    var chat = prop_('TG_CHAT_' + o.who.toUpperCase());
    if (!chat) return false;
    var v = ntPaparan_(o), r = tgSend_(chat, v.text, v.kb);
    if (!r.ok) return false;
    withLock_(10000, function () { var x = ntCari_(o.id); if (x && x.status === 'hantar') { x.status = 'menunggu'; ntTulis_(x); } });
    return true;
  } catch (e) { console.error('notif', tapisRahsia_(e && e.message || e)); return false; }
}
// Dipanggil oleh telegramPoll: cuba semula notifikasi yang gagal dihantar ke Telegram
function ntTick_() {
  if (!prop_('NOTIF_TUNGGU')) return;
  props_().deleteProperty('NOTIF_TUNGGU');
  var gagal = false;
  readRows_(NT_CFG_).slice(-60).map(ntObj_).forEach(function (o) {
    if (ntUmurSaat_(o) > 3 * 86400) return;
    if (o.status === 'maklum') {   // sudah direkod tetapi makluman gagal dihantar
      var t = modFindObj_('belanja', o.txn), r = { ok: true };
      if (t) { try { r = tgSend_(prop_('TG_CHAT_' + o.who.toUpperCase()), '🔔 Direkod terus\n✅ RM ' + o.jumlah.toFixed(2) + ' · ' + t.category + ' · ' + (t.note || ''), txType_(t) === 'Perbelanjaan' ? tgKatButtons_(t.id, t.category) : [[{ text: '🗑️ Batal rekod', callback_data: 'bx:' + t.id }]]); } catch (e) { r = { ok: false }; } }
      if (r.ok) withLock_(10000, function () { o.status = 'direkod'; ntTulis_(o); }); else gagal = true;
      return;
    }
    if (o.status !== 'hantar') return;
    if (ntUmurSaat_(o) < 90 || !ntHantar_(o)) gagal = true;
  });
  if (gagal) props_().setProperty('NOTIF_TUNGGU', '1');
}

// Butang Telegram. nb = belanja, nm = duit masuk, np = pindahan, nl = bil atau ansuran dibayar, nu = batal bayaran bil, nx = abaikan
function ntButang_(d, who) {
  var p = d.split(':'), aksi = p[0];
  var hasil = withLock_(20000, function () {
    var o = ntCari_(p[1]);
    if (!o || o.who !== who) return { note: 'Tidak dijumpai', view: { text: 'Notifikasi ini sudah tiada.', kb: [] } };
    if (aksi === 'nu') return ntBatalBayar_(o);
    if (o.status === 'direkod' || o.status === 'maklum') return { note: 'Sudah direkod' };
    if (o.status === 'gabung') return { note: 'Sudah direkod sebagai pindahan', view: { text: '↔️ RM ' + o.jumlah.toFixed(2) + ' sudah direkod sebagai pindahan.', kb: [] } };
    if (o.status === 'abai') return { note: 'Sudah diabaikan' };
    if (aksi === 'nx') { o.status = 'abai'; ntTulis_(o); return { note: 'Diabaikan', view: { text: 'Diabaikan: RM ' + o.jumlah.toFixed(2) + (o.nama ? ' · ' + o.nama : ''), kb: [] } }; }

    if (aksi === 'nl') return ntBayar_(o, p[2]);
    if (aksi === 'nb') { var cb = ntCalon_(o); if (cb.length && cb[0].s === 1) ntBilIngatSet_(o, '-'); }

    var label = o.bank ? NT_BANK_[o.bank].n : 'Bank', pas = aksi === 'np' && o.pasangan ? ntCari_(o.pasangan) : null;
    var rec = { amount: o.jumlah, date: o.masa.substring(0, 10), who: who, tel: o.id.replace(/[^a-z0-9]/g, '') };
    // Jenis asal pindahan menyimpan akaun sumber dan destinasi; belanja / duit masuk menggunakan akaun bank itu sendiri
    var sendiri = o.pasangan || o.jenis === 'reload' ? ntAkaun_(who, o.bank, o.kad) : o.akaun;
    if (aksi !== 'np' && ntKurangKad_(o)) {
      o.akaun = p[2] !== undefined ? (ntSumber_(o)[Number(p[2])] || {}).id || '' : ntAkaun_(who, o.bank, o.kad);   // akaun mungkin baru ditambah
      if (!o.akaun) return { note: 'Pilih atau tambah akaun kad kredit dahulu', view: ntPaparan_(o) };
      if (p[2] !== undefined) ntIngatSet_(o, o.akaun);
      sendiri = o.akaun;
    }
    if (aksi === 'np') {
      if (o.jenis === 'reload' && p[2] !== undefined && !o.akaun) o.akaun = (ntSumber_(o)[Number(p[2])] || {}).id || '';
      if (o.jenis === 'sendiri' && p[2] !== undefined && !o.ke) { o.ke = (ntSumber_(o)[Number(p[2])] || {}).id || ''; if (o.ke) ntIngatSet_(o, o.ke); }
      if (o.jenis === 'kad' && !o.ke) {
        o.ke = p[2] !== undefined ? (ntSumber_(o)[Number(p[2])] || {}).id || '' : ntAkaun_(who, o.bank, o.kad);
        if (o.ke && p[2] !== undefined) ntIngatSet_(o, o.ke);
      }
      if (!ntBolehPindah_(o)) return { note: 'Akaun tidak lengkap' };
      rec.type = 'Pindahan'; rec.account = o.akaun; rec.toAccount = o.ke;
      rec.note = o.jenis === 'kad' ? 'Bayar kad ' + ntNamaAkaun_(o.ke) : o.jenis === 'tunai' ? 'Pengeluaran tunai' : o.jenis === 'reload' || pas && pas.jenis === 'reload' ? 'Tambah nilai TNG' : 'Pindahan sendiri';
    } else {
      rec.type = aksi === 'nm' ? 'Pendapatan' : 'Perbelanjaan';
      rec.account = sendiri || defaultAccount_(who); rec.note = o.nama || label;
      if (aksi === 'nm') {
        var kp = modRows_('kategori').filter(function (k) { return k.kind === 'Pendapatan'; });
        rec.category = (kp.filter(function (k) { return k.name === 'Pendapatan Lain'; })[0] || kp[0] || { name: 'Lain-lain' }).name;
      } else rec.category = o.kat;
    }
    var r = txnSave(rec);
    if (!r.success) return { note: str_('Gagal: ' + r.message, 180) };
    o.status = 'direkod'; o.txn = r.id || ''; ntTulis_(o);
    if (pas) {   // sebelah lagi pindahan yang sama: buang rekodnya jika sudah disimpan sebagai belanja / duit masuk
      if (pas.txn && modFindObj_('belanja', pas.txn)) modDelete('belanja', pas.txn);
      pas.status = 'gabung'; ntTulis_(pas);
    }
    var acc = ntNamaAkaun_(rec.account), rm = '✅ RM ' + o.jumlah.toFixed(2) + ' · ';
    if (aksi === 'np') return { note: 'Direkod', view: { text: rm + rec.note + '\n' + acc + ' ke ' + ntNamaAkaun_(rec.toAccount), kb: [[{ text: '🗑️ Batal rekod', callback_data: 'bx:' + r.id }]] } };
    if (aksi === 'nm') return { note: 'Direkod', view: { text: rm + rec.category + ' · ' + rec.note + (acc ? ' · ' + acc : ''), kb: [[{ text: '🗑️ Batal rekod', callback_data: 'bx:' + r.id }]] } };
    return { note: 'Direkod', view: { text: rm + rec.category + ' · ' + rec.note + (acc ? ' · ' + acc : '') + '\nKategori salah? Tekan untuk tukar:', kb: tgKatButtons_(r.id, rec.category) } };
  });
  selepasTulis_();
  return hasil;
}

// ---------- Tetapan dalam app (Lagi > Bot Telegram) ----------
function ntUrl_() {
  var u = ''; try { u = ScriptApp.getService().getUrl() || ''; } catch (e) {}
  return u.replace(/\/dev$/, '/exec');
}
function ntData_() {
  var w = CURRENT_WHO_, k = prop_(ntKunciNama_(w)), u = ntUrl_(), last = String(prop_('NOTIF_LAST_' + w.toUpperCase())).split('|');
  return { success: true, on: !!k, auto: prop_('NOTIF_TANYA_' + w.toUpperCase()) !== '1', hadAuto: NT_HAD_AUTO_, tg: !!prop_('TG_CHAT_' + w.toUpperCase()), url: k && u ? u + '?k=' + k : '',
           banks: Object.keys(NT_BANK_).map(function (b) { return { k: b, n: NT_BANK_[b].n, akaun: ntNamaAkaun_(ntAkaun_(w, b)),
             kad: modRows_('akaun').filter(function (a) { return a.owner === w && a.kind === 'Kad kredit' && NT_BANK_[b].re.test(a.name); }).map(function (a) { return a.name; }).join(', ') }; }),
           last: last.length > 1 ? { at: last[0], teks: last.slice(1).join('|') } : null };
}
function notifData() { return api_(ntData_); }
// aksi: 'baru' (hidupkan, atau ganti pautan lama) | 'mati' | 'auto' (rekod terus) | 'tanya' (sentiasa tanya)
function notifKunci(aksi) {
  return api_(function () {
    if (PIN_WHO_.indexOf(CURRENT_WHO_) < 0) throw new Error('Sila log masuk dahulu.');
    var nk = ntKunciNama_(CURRENT_WHO_);
    if (aksi === 'auto') props_().deleteProperty('NOTIF_TANYA_' + CURRENT_WHO_.toUpperCase());
    else if (aksi === 'tanya') props_().setProperty('NOTIF_TANYA_' + CURRENT_WHO_.toUpperCase(), '1');
    else if (aksi === 'mati') props_().deleteProperty(nk);
    else if (aksi === 'baru') {
      if (!prop_('TG_CHAT_' + CURRENT_WHO_.toUpperCase())) throw new Error('Sambung Telegram anda dahulu.');
      props_().setProperty(nk, sha_(Utilities.getUuid() + Utilities.getUuid() + pinSalt_()).toLowerCase().replace(/[^a-f0-9]/g, '').substring(0, 48));
      if (!ntSiapa_(prop_(nk))) { props_().deleteProperty(nk); throw new Error('Kunci tidak dapat dicipta. Cuba lagi.'); }
    } else throw new Error('Tindakan tidak sah.');
    return ntData_();
  });
}
// Uji dari luar, seperti telefon: memastikan pautan betul, versi baharu sudah di-deploy dan akses ialah Anyone
function notifUji() {
  return api_(function () {
    var d = ntData_();
    if (!d.url) throw new Error('Pautan belum ada.');
    var j = null;
    try { j = JSON.parse(UrlFetchApp.fetch(d.url, { method: 'post', contentType: 'application/json', payload: JSON.stringify({ uji: 1 }), muteHttpExceptions: true }).getContentText()); } catch (e) {}
    if (!j || !j.ok) throw new Error('Pautan tidak menjawab. Pastikan New version sudah di-deploy dan akses ialah Anyone.');
    return { success: true };
  });
}
