# 🏡 Hub Rumah

Hub Rumah ialah aplikasi web untuk suami dan isteri mengurus rumah tangga di satu tempat: kewangan, dapur, anak, kesihatan, kenderaan, rumah, dokumen dan kalendar.

Aplikasi ini berjalan sepenuhnya dalam akaun Google anda sendiri. Data disimpan dalam Google Sheets, manakala gambar, resit dan dokumen disimpan dalam Google Drive. Tiada pelayan lain yang perlu disewa.

> Repo ini mengandungi kod sahaja. Data keluarga, PIN, token dan pautan app **tidak** disimpan di sini.

**Kandungan**

- [Ciri-ciri](#ciri-ciri)
- [Cara ia berfungsi](#cara-ia-berfungsi)
- [Pemasangan](#pemasangan)
- [Tetapan (Script Properties)](#tetapan-script-properties)
- [Pasang pada telefon](#pasang-pada-telefon)
- [Bot Telegram](#bot-telegram)
- [Keselamatan dan privasi](#keselamatan-dan-privasi)
- [Sandaran dan pemulihan](#sandaran-dan-pemulihan)
- [Kemas kini versi](#kemas-kini-versi)
- [Penyelesaian masalah](#penyelesaian-masalah)
- [Panduan untuk pembangun](#panduan-untuk-pembangun)
- [Had dan penafian](#had-dan-penafian)

## Ciri-ciri

App mempunyai enam bahagian utama: **Hari Ini, Kalendar, Tugasan, Bajet, Dapur** dan **Lagi**.

### Hari Ini
- Ringkasan perkara yang perlu tindakan, acara, tugasan, waktu solat, menu dan barang yang perlu dibeli.
- Bil, servis, dokumen dan perkara lain boleh terus diuruskan dari sini, atau disembunyikan hingga esok.

### Kalendar
- Memaparkan Google Calendar suami dan isteri, termasuk pautan kalendar iCloud (pilihan).
- Menyokong acara berulang dan imbasan poster acara.
- Cuti umum mengikut negeri, dengan senarai setahun bagi setiap negeri dan cuti ganti.
- Semua tarikh penting daripada modul lain turut dipaparkan.

### Tugasan
- Tugasan sekali, harian, mingguan, bulanan, tahunan atau pada hari tertentu.
- Bahagian **Kerja** untuk kerja ofis: tambah dengan satu baris, dan terima senarai yang belum siap di Telegram pada pagi hari bekerja. Hujung minggu dan cuti umum mengikut negeri yang dipilih dalam Kalendar.
- Boleh diberikan kepada Suami, Isteri, Bersama atau Bergilir.
- Menyokong langkah kerja, anggaran kos, sejarah dan templat rutin rumah.

### Bajet
- Empat bahagian: **Ringkasan**, **Transaksi**, **Akaun** dan **Urus** (bil, hutang, berulang, tabung, had, pendapatan dan kategori).
- Akaun bank, e-dompet, tunai dan kad kredit, dengan pendapatan, perbelanjaan dan pindahan.
- **Pilih akaun** menentukan baki akaun mana yang ditunjuk, berasingan bagi Suami dan Isteri. Akaun yang tidak dipilih hilang dari halaman depan Bajet dan tidak dikira dalam "Boleh belanja".
- Kategori belanja diteka daripada catatan, berdasarkan rekod lepas anda, dan boleh ditukar.
- Bajet dikira mengikut **tempoh gaji**, bukan bulan kalendar.
- Had kategori dengan amaran pada 80% dan 100%.
- Bil dan langganan, auto-debit, hutang dan ansuran, transaksi berulang, serta tabung dan sasaran.
- Imbasan resit untuk mengisi jumlah dan barang, yang disemak oleh pengguna sebelum disimpan.
- Analitik tempoh gaji dan **Laporan setahun** berbanding tahun sebelumnya.

### Fail Cukai
- Mencadangkan belanja yang mungkin boleh dituntut sebagai pelepasan cukai LHDN. Pengguna mengesahkan setiap satu.
- Mengira had setiap pelepasan dan menunjukkan ruang yang perlu diisi dalam e-Filing, berasingan bagi Suami dan Isteri.
- Mengumpulkan semua resit ke satu folder Google Drive bersama ringkasan PDF.

### Dapur
- Inventori mengikut zon simpanan dengan status Ada, Sikit atau Habis.
- Senarai beli automatik yang disusun mengikut lorong pasar raya. Tanda troli disimpan dalam telefon apabila isyarat lemah dan dihantar kemudian.
- Tarikh luput dan senarai "Guna dulu".
- Menu mingguan, dan resepi yang boleh diimport daripada laman web, TikTok, Facebook, Instagram atau YouTube.
- Lauk anak dalam chiller atau freezer dengan tempoh simpanan.

### Lagi

| Modul | Kegunaan |
| --- | --- |
| Anak | Profil dan rekod tumbesaran |
| Tadika / Sekolah | Yuran, aktiviti, jadual mingguan, barang untuk dibawa dan bacaan takwim sekolah |
| Kesihatan | Temujanji, vaksin mengikut Program Imunisasi Kebangsaan, rawatan dan profil kesihatan |
| Perjalanan | Senarai semak balik kampung, bercuti atau luar negara yang boleh digunakan semula |
| Rumah | Jadual selenggara, peralatan dan waranti, kerosakan, serta diari pembelian rumah pertama dengan kiraan kos |
| Kenderaan | Servis, odometer, cukai jalan dan insurans |
| Dokumen Penting | Salinan dokumen dan peringatan tarikh luput |
| Tarikh | Semua tarikh dari setiap modul, termasuk hari lahir dan ulang tahun |
| Wishlist | Barang idaman, yang boleh dijadikan tabung atau direkod sebagai belanja |
| Sejarah Aktiviti | Siapa mengubah apa dan bila |

Tetapan tema terang atau gelap, peringatan harian, PIN, sandaran dan zon waktu solat juga terletak dalam **Lagi**.

## Cara ia berfungsi

```mermaid
flowchart LR
  A[Telefon atau komputer] --> B[Google Apps Script]
  P[Halaman PWA, pilihan] --> A
  B --> C[(Google Sheets)]
  B --> D[(Google Drive)]
  B --> E[Google Calendar]
  B --> F[Telegram dan e-mel]
```

| Fail | Fungsi |
| --- | --- |
| `Code.gs` | Teras pelayan: PIN dan sesi, kunci penulisan, bacaan Sheet, kalendar, wishlist dan OCR |
| `Modul.gs` | Semua modul lain: bajet, dapur, tugasan, cukai, kesihatan, Telegram, sandaran dan sebagainya |
| `Index.html` | Keseluruhan antara muka: HTML, CSS dan JavaScript |
| `alat/kemas-kini.sh` | Menghantar versi baharu ke Apps Script, dari Google Cloud Shell atau GitHub Actions |
| `docs/` | Halaman PWA di GitHub Pages untuk memasang app pada skrin penuh |

Tab dalam Google Sheets dan kebanyakan folder Drive dicipta secara automatik apabila mula digunakan.

## Pemasangan

Anda hanya memerlukan akaun Google. Ikut langkah ini mengikut susunan.

1. **Cipta Google Sheet** kosong. Salin ID daripada alamatnya, iaitu bahagian antara `/d/` dan `/edit`.
2. **Buka [Google Apps Script](https://script.google.com)** dan cipta projek baharu.
3. **Salin tiga fail** daripada repo ini ke dalam projek. Gunakan nama yang sama: `Code`, `Modul` (jenis Script) dan `Index` (jenis HTML).
4. **Tetapkan zon masa** dalam Project Settings kepada `Asia/Kuala_Lumpur`. Pastikan Google Sheet dan Google Calendar menggunakan zon masa yang sama.
5. **Tambah Script Properties** dalam Project Settings:
   - `SPREADSHEET_ID`: ID daripada langkah 1.
   - `PIN_SUAMI` dan `PIN_ISTERI`: PIN 6 digit pilihan anda. App menukarnya kepada hash dan memadam nilai asal apabila dibuka buat kali pertama.
6. **Tambah Drive API**: dalam editor, tekan **Services (+)** dan pilih Drive API v3. Ia diperlukan untuk imbasan resit dan poster.
7. **Beri kebenaran**: jalankan `setupDailyReminder` sekali dari editor dan benarkan akses yang diminta. Langkah ini turut menghidupkan ringkasan harian.
8. **Terbitkan app**: Deploy > New deployment > Web app. Tetapkan **Execute as: Me** dan **Who has access: Anyone**.
9. **Buka pautan** yang berakhir dengan `/exec`, pilih Suami atau Isteri, kemudian masukkan PIN.
10. **Hidupkan sandaran harian** dan tekan **Semak sistem** dalam Lagi > Sistem & sandaran.

> **Penting:** tetapkan PIN sendiri dalam langkah 5 sebelum membuka app. Jika tidak, app memasang PIN lalai sementara yang tertera dalam kod awam ini.

## Tetapan (Script Properties)

Hanya `SPREADSHEET_ID` diperlukan. Yang lain adalah pilihan.

| Nama | Kegunaan |
| --- | --- |
| `SPREADSHEET_ID` | ID Google Sheet yang menyimpan data |
| `PIN_SUAMI`, `PIN_ISTERI` | Tetapkan atau set semula PIN 6 digit |
| `ISTERI_CALENDAR_ID` | ID Google Calendar isteri |
| `ISTERI_WEBCAL_URL` | Pautan kalendar iCloud isteri |
| `REMINDER_EMAILS` | E-mel penerima ringkasan harian, dipisahkan dengan koma |
| `TELEGRAM_BOT_TOKEN` | Token bot Telegram |
| `DOCS_SHARE_WITH` | E-mel yang boleh melihat folder Dokumen Penting |
| `ALLOW_EMBED` | Isi `1` untuk membenarkan app dibuka melalui halaman PWA |
| `APP_ICON_URL` | Pautan ikon PNG anda sendiri |

App turut menyimpan beberapa tetapan sendiri di tempat yang sama. Jangan padam nama yang tidak anda kenali.

## Pasang pada telefon

**Android (Chrome), skrin penuh**

1. Tambah `ALLOW_EMBED` = `1` dalam Script Properties.
2. Buka [halaman pemasangan](https://nurafiqharun.github.io/HubRumah/) dan tampal pautan `/exec` anda.
3. Tekan **Sambung**, kemudian **Pasang**.

Pautan itu disimpan dalam telefon sahaja dan tidak dihantar ke GitHub.

**iPhone (Safari)**

Buka pautan `/exec`, tekan butang Kongsi, kemudian pilih **Tambah ke Skrin Utama**.

## Bot Telegram

Bot ini adalah pilihan. Cipta bot melalui [@BotFather](https://t.me/BotFather), simpan tokennya sebagai `TELEGRAM_BOT_TOKEN`, kemudian sambungkan dalam Lagi > Bot Telegram & notifikasi. Setiap orang disambungkan dengan kod sekali guna, dan bot juga boleh dimasukkan ke dalam group keluarga.

| Arahan | Fungsi |
| --- | --- |
| `/hariini` | Ringkasan hari ini |
| `/beli susu, roti` | Tambah ke senarai beli |
| `/senarai` | Lihat senarai beli dan tanda troli |
| `/tugas buang sampah esok` | Tambah tugasan |
| `/tugasan` | Lihat dan siapkan tugasan |
| `/kerja siapkan laporan esok` | Tambah kerja ofis (sembang peribadi). `/kerja` sahaja memaparkan senarai |
| `/acara klinik anak esok 10pg` | Tambah acara kalendar |
| `/esok`, `/minggu` | Acara esok atau 7 hari akan datang |
| `12.50 nasi lemak` | Rekod belanja (sembang peribadi). `/b` di hadapan juga boleh |
| Gambar resit | Rekod belanja (sembang peribadi). Kapsyen seperti `45.90 Lotus's` menggantikan bacaan gambar |
| `/km 45230` | Kemas kini odometer |
| `/lauk` | Senarai lauk anak |
| `/bantuan` | Senarai arahan |

Dalam sembang peribadi, `beli …`, `tugas …` dan `kerja …` juga boleh ditaip tanpa `/`. Bot bertanya dahulu jika nombor dalam mesej mungkin bukan harga atau melebihi RM500, dan memberi amaran jika jumlah yang sama sudah direkod.

Bot menyemak mesej setiap minit, jadi jawapan mungkin mengambil masa sehingga seminit. Bot juga boleh menghantar peringatan acara, tugasan yang belum siap, barang sekolah untuk esok, amaran bajet dan perubahan terkini ke group.

### Notifikasi bank

Telefon boleh menghantar notifikasi TNG eWallet, Bank Islam dan Maybank ke Hub Rumah. Bot membaca jumlah, nama dan jenis transaksi. Transaksi yang jelas direkod terus, dan bot menghantar makluman dengan butang **Batal rekod** serta tukar kategori. Bot bertanya dahulu jika teks tidak jelas, jumlah melebihi RM500, transaksi mungkin bil, gaji atau pindahan sendiri, atau rekod yang sama sudah ada. Matikan **Rekod terus tanpa bertanya** jika mahu ditanya setiap kali.

1. Sambung Telegram anda, kemudian tekan **Hidupkan** di bawah **Notifikasi bank** dalam Lagi > Bot Telegram & notifikasi.
2. Tekan **Uji pautan**. Akses web app mesti **Anyone**.
3. Tekan **Salin pautan** bagi setiap bank dan ikut arahan pemasangan dalam kad itu.

| Telefon | Keperluan |
| --- | --- |
| iPhone | iOS 27 atau lebih baharu, dengan app Shortcuts |
| Android | App MacroDroid dengan akses notifikasi |

Tambah nilai TNG dan pindahan antara akaun sendiri dikendalikan sebagai **Pindahan** supaya tidak dikira sebagai belanja. Bagi pindahan ke akaun sendiri, bot bertanya akaun destinasi sekali dan mengingati pilihan itu. Jika transaksi itu mungkin bil atau ansuran, bot menawarkan butang **Ya, bil … dibayar**, yang merekod belanja, memajukan tarikh akhir bil atau mengurangkan baki hutang sekali gus. Pilihan bagi setiap nama diingat, dan **Batal** memulangkan semuanya. Format mesej setiap bank boleh berubah, jadi semak makluman bot dari semasa ke semasa.

**Kad debit dan kad kredit.** Bot membaca jenis kad dan 4 digit akhirnya daripada notifikasi. Belanja kad debit masuk ke akaun bank, dan belanja kad kredit masuk ke akaun jenis **Kad kredit** yang namanya mengandungi nama bank itu. Tambah akaun itu dalam Bajet > Akaun. Jika ada beberapa kad kredit bagi bank yang sama, bot bertanya sekali bagi setiap kad dan mengingatinya, atau letakkan 4 digit akhir dalam nama akaun. Bayaran bil kad kredit direkod sebagai **Pindahan** dari bank ke kad, supaya belanja tidak dikira dua kali.

## Keselamatan dan privasi

- Setiap permintaan data disemak di pelayan dengan sesi PIN. Hanya fungsi dalam senarai putih boleh dipanggil.
- PIN disimpan sebagai hash. Lima PIN salah berturut-turut mengunci log masuk selama 15 minit, dan 15 kali salah dalam sehari menguncinya selama 24 jam. Pemilik dimaklumkan melalui e-mel.
- Sesi kekal selama 30 hari bagi setiap peranti dan boleh ditamatkan dalam Lagi > PIN & peranti.
- Pautan notifikasi bank mengandungi kunci rahsia bagi setiap orang. Sesiapa yang memilikinya boleh menambah rekod sehingga RM500 setiap satu, tetapi tidak boleh membaca data. Setiap rekod dimaklumkan di Telegram, dan pautan boleh ditukar pada bila-bila masa. Teks penuh notifikasi tidak disimpan, dan mesej TAC atau OTP dibuang. Jika jumlah RM tidak dijumpai, permulaan teks terakhir dipaparkan dalam app dengan nombor ditutup.
- Fail yang dimuat naik kekal peribadi dalam Google Drive anda, kecuali folder dokumen yang anda kongsi melalui `DOCS_SHARE_WITH`.
- Suami dan Isteri boleh melihat semua transaksi masing-masing. App ini tidak menyediakan rekod peribadi antara pasangan.
- Kerja ofis tidak dihantar ke group keluarga dan tidak bercampur dengan senarai pasangan, tetapi pasangan masih boleh melihatnya dengan memilih nama anda dalam Tugasan.
- Sesiapa yang mempunyai pautan `/exec` boleh membuka skrin PIN. Kongsi pautan itu dengan keluarga sahaja.

App berhubung dengan perkhidmatan luar ini apabila ciri berkaitan digunakan: JAKIM e-Solat (sandaran: waktusolat.app), Telegram, laman asal resepi atau kalendar iCloud, serta Google Fonts, jsDelivr dan cdnjs untuk fon, ikon dan pembaca PDF.

**Jangan muat naik** ID Sheet, token, PIN, pautan `/exec` atau data sebenar ke dalam repo ini.

## Sandaran dan pemulihan

- Sandaran harian berjalan sekitar 3 pagi setelah dihidupkan. App menyimpan 14 salinan harian terbaharu dan 8 salinan mingguan.
- Resit, gambar dan dokumen turut disalin ke folder `Hub Rumah Tangga - Sandaran`.
- Data juga boleh dihantar seminggu sekali ke e-mel sebagai fail Excel, atau dimuat turun pada bila-bila masa.
- **Hari Ini** memberi amaran jika tiada sandaran dibuat selama 3 hari.
- Rekod yang dipadam disimpan dalam **Tong Sampah** (Lagi > Sistem & sandaran) selama 30 hari. Butang **Batal** juga muncul sebaik sahaja rekod dipadam.
- Untuk memulihkan, buka Lagi > Sistem & sandaran dan pilih salinan. Data semasa disandarkan dahulu sebelum pemulihan.

## Kemas kini versi

Buat sandaran dahulu dalam Lagi > Sistem & sandaran, kemudian pilih satu cara.

### Automatik selepas merge

Apabila `Code.gs`, `Modul.gs` atau `Index.html` berubah dalam branch utama, GitHub menghantar versi itu ke app anda. Keputusannya ada dalam [Actions](https://github.com/NurAfiqHarun/HubRumah/actions/workflows/kemas-kini-app.yml).

Persediaan sekali sahaja:

1. Selesaikan dahulu cara "Dengan satu arahan" di bawah sekali.
2. Di GitHub, buka [Settings > Environments](https://github.com/NurAfiqHarun/HubRumah/settings/environments) dan cipta environment bernama `app`.
3. Dalam **Deployment branches and tags**, pilih **Selected branches and tags** dan tambah nama branch utama sahaja.
4. Dalam Cloud Shell, jalankan arahan yang sama dengan `auto` di hujungnya. Salin kunci yang dipaparkan.
5. Dalam environment `app`, tekan **Add environment secret**, namakan `HUB_KUNCI` dan tampal kunci itu.

Untuk menguji atau mengembalikan versi, buka Actions > **Kemas kini app** > **Run workflow** dan pilih `semak`, `kemas` atau `balik`.

Kunci itu mengandungi log masuk Google yang boleh mengubah semua projek Apps Script dalam akaun anda. Hidupkan pengesahan dua langkah GitHub. Untuk membatalkannya, buang akses clasp di [akaun Google anda](https://myaccount.google.com/connections) dan padam secret itu.

### Dengan satu arahan (dalam browser)

Persediaan sekali sahaja: hidupkan **Google Apps Script API** di [tetapan Apps Script](https://script.google.com/home/usersettings), dan sediakan Script ID (Project Settings > IDs) serta pautan `/exec` app anda.

1. Buka [Google Cloud Shell](https://shell.cloud.google.com) dengan akaun Google pemilik skrip.
2. Tampal arahan ini dan tekan Enter:

   ```bash
   bash <(curl -fsSL https://raw.githubusercontent.com/NurAfiqHarun/HubRumah/HEAD/alat/kemas-kini.sh)
   ```

3. Kali pertama, ikut arahan log masuk dan masukkan Script ID serta pautan app. Selepas itu semuanya diingati.
4. Taip `ya` untuk menghantar versi yang dipaparkan.

Skrip mengambil tiga fail dari branch utama repo ini, menyemaknya, menyimpan salinan kod lama, kemudian men-deploy pada pautan yang sama. Tambah `semak` di hujung arahan untuk membandingkan sahaja, atau `balik` untuk kembali kepada versi sebelumnya.

Log masuk, Script ID dan pautan app disimpan dalam folder `~/.hubrumah` dan fail `~/.clasprc.json` di Cloud Shell anda, bukan dalam repo. Google memadam folder itu selepas 120 hari tidak digunakan. Jika itu berlaku, buat persediaan sekali lagi. Jangan kongsi `~/.clasprc.json`.

### Dengan menampal fail

1. Gantikan kandungan ketiga-tiga fail dalam Apps Script dan simpan.
2. Pilih **Deploy > Manage deployments > ikon pensel > New version > Deploy**. Pautan app kekal sama.

Gantikan ketiga-tiga fail bersama-sama. App memberi amaran jika versinya tidak sama.

Selepas kemas kini, pastikan nombor versi dalam Lagi > Sistem & sandaran sudah berubah, kemudian tekan **Semak sistem**.

## Penyelesaian masalah

| Masalah | Penyelesaian |
| --- | --- |
| Perubahan tidak muncul selepas menampal kod | Pastikan anda memilih **New version** semasa deploy, kemudian muat semula app |
| Lupa PIN | Tambah `PIN_SUAMI` atau `PIN_ISTERI` dengan PIN 6 digit baharu, kemudian buka app semula |
| Log masuk dikunci | Tunggu tempoh kunci tamat, atau jalankan `bukaKunciPin` dari editor |
| Imbasan resit gagal | Pastikan Drive API v3 ditambah dalam Services |
| Tarikh tersasar sehari | Samakan zon masa skrip, Sheet dan Calendar |
| Halaman lambat pada kali pertama | Kali pertama selepas log masuk atau kemas kini versi, data semua halaman masih dimuatkan di latar. Selepas itu halaman dibuka daripada salinan dalam telefon |
| Halaman terus memuatkan | Tekan **Cuba lagi** yang muncul apabila pelayan gagal atau tidak menjawab dalam 25 saat |
| Halaman PWA kosong | Semak `ALLOW_EMBED` = `1`, akses **Anyone** dan pautan berakhir dengan `/exec` |
| Notifikasi bank tidak sampai | Tekan **Uji pautan**, kemudian semak **Notifikasi terakhir** dalam kad Bot Telegram |
| Ringkasan harian atau bot tidak berjalan | Jalankan `setupDailyReminder` atau `telegramSetupEditor` dari editor dan beri kebenaran |

## Panduan untuk pembangun

- Tiada langkah binaan. Kod ditampal terus ke Apps Script (runtime V8).
- Naikkan versi yang sama dalam `VERSI_CODE_`, `VERSI_MODUL_` dan `VERSI_UI` bagi setiap keluaran.
- Paparan menggunakan kotak berwarna: `sec(tajuk, isi, pautan, pad, kelas)` membina satu kotak, dan kelas `k-*` memilih warnanya. Warna terang dan gelap ditetapkan bersama di hujung `<style>`.
- Setiap modul dalam `MOD_META` perlu paparan dalam `MOD_UI` (`Index.html`). Halaman yang datanya sudah ada dipaparkan serta-merta dan dikemas kini di latar (`modSedia`, `paparModul`).
- `budgetSummary` dan `hariIniData` membawa senarai semua halaman Bajet dalam `senarai`, supaya halaman itu tidak perlu panggilan sendiri untuk dibuka.
- Jawapan bacaan halaman disimpan dalam telefon (`HAL`, awalan `hub_hi_h_`) dan dipaparkan dahulu apabila app dibuka semula. `pukalData` mengambil data semua halaman dalam satu panggilan di latar. Modul baharu dengan fungsi bacaan sendiri perlu ditambah ke `HAL` (`Index.html`) dan `PUKAL_` (`Modul.gs`), dan fungsi penulisannya mesti dikenali oleh `RPC_TULIS`.
- Diari Rumah disimpan sambil ditaip, jadi salinan dalam telefon hanya untuk dibaca sehingga data terkini tiba (`rdKunci`).
- Fungsi baharu yang dipanggil oleh antara muka mesti ditambah ke `RPC_ALLOW_` dalam `Code.gs`. Gunakan `api_` untuk bacaan dan `write_` untuk penulisan.
- Medan baharu dalam `MODULES_` mesti ditambah di **hujung** senarai `fields`, kerana lajur Sheet mengikut susunan itu.
- Had dan kod pelepasan cukai terletak dalam `CUKAI_GRP_` dan `CUKAI_KAT_`. Semak semula setiap tahun.
- Peraturan meneka kategori terletak dalam `TEKA_KAT_`, `MAKAN_RE_` dan `MINYAK_RE_` (`Modul.gs`). Bot dan borang app menggunakan senarai yang sama.
- Cuti umum setiap tahun terletak dalam `CUTI_JADUAL_` (`Code.gs`). Tambah tahun baharu apabila Jabatan Perdana Menteri mengeluarkan jadualnya. Tahun yang tiada di situ dibaca daripada kalendar cuti Google.
- Jadual gaji penjawat awam terletak dalam `PAY_SEED_`. Semak dengan pekeliling rasmi setiap tahun.

## Had dan penafian

- App ini direka untuk dua pengguna: Suami dan Isteri.
- Google Apps Script mempunyai kuota harian dan had masa bagi setiap larian. Senarai resit yang panjang mungkin perlu dikumpulkan dalam beberapa pusingan.
- App memerlukan internet untuk dibuka. Selepas dibuka, belanja baharu, tanda troli dan senarai perjalanan disimpan dalam telefon apabila talian terputus dan dihantar kemudian. Belanja yang belum dihantar tidak dikira dalam baki.
- Jika dua telefon mengubah rekod yang sama, perubahan pada medan berlainan digabungkan dan app bertanya jika medan yang sama diubah. Diari Rumah tidak termasuk: simpanan terakhir yang kekal.
- Had cukai ialah untuk Tahun Taksiran 2026, manakala nombor ruang merujuk Borang BE 2025. Rujuk [LHDN](https://www.hasil.gov.my) sebelum memfailkan cukai.
- Maklumat vaksin, tempoh simpanan makanan dan kiraan pembelian rumah ialah panduan sahaja. Rujuk klinik, bank atau peguam untuk keputusan sebenar.
