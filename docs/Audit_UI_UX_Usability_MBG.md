# Audit UI/UX dan Usability — Sistem Pemantauan MBG Kota Bandung

## Bagian 1 — Halaman Publik dan Dasbor Admin

Audit UI/UX dan Usability pada Bagian 1 ini mencakup Halaman Publik (Light & Dark Mode), Halaman Login Admin, serta Dasbor Admin (Overview, Analitik Spasial, Buruan SAE, Kapasitas SPPG, dan Outlier) untuk Sistem Pemantauan Makan Bergizi Gratis (MBG) Kota Bandung.

---

## 1. Evaluasi Berdasarkan 5 Aspek Utama

### A. Hierarki Visual & Tata Letak (Layout & Grid)

- **Alur Pandang (Visual Flow):**
- **Halaman Publik:** Mengikuti pola **Z-pattern** di area *Hero Section* (teks kiri ke foto kanan) lalu beralih ke **Single-Column Vertical Flow** pada bagian kartu metrik dan peta interaktif. Alur ini sangat efektif menuntun masyarakat umum dari pemahaman konteks program menuju eksplorasi data.

- **Dasbor Admin:** Mengikuti **F-pattern** klasik yang ideal untuk pemindaian data cepat (KPI di baris atas, grafik analitik di tengah, dan tabel detail di bawah).
- **Ruang Kosong (White Space) & Grid:** Pemanfaatan *padding* di dalam kartu dan *gap* antar-elemen pada dasbor admin sudah konsisten (menggunakan sistem *4-column* dan *2-column grid*). Namun, pada tabel **Kapasitas SPPG** dan **Outlier**, distribusi lebar kolom terlalu renggang sehingga menyisakan ruang kosong horizontal yang berlebihan di antara kolom teks dan angka.
- **Perataan (Alignment):** Pada tabel data (**Buruan SAE, Kapasitas SPPG, Outlier**), seluruh kolom numerik (`RW`, `TAHUN`, `BEBAN SISWA`, `JARAK OPT`, `SKOR DISTRIBUSI`, `WAKTU`, `SISWA`) saat ini diratakan ke kiri (*left-aligned*). Dalam standar desain tabel data, angka desimal dan satuan kuantitas wajib menggunakan *right-alignment* (rata kanan) agar nilai satuan, puluhan, dan desimal sejajar secara vertikal dan mudah dibandingkan.

### B. Tipografi & Readability

- **Skala Huruf (Font Scale) & Hierarki:** Pembagian ukuran antara *Heading 1* (`Sistem Pemantauan Makan Bergizi Gratis`), *Section Title* (`Statistik Program MBG`, `Dashboard`), dan angka utama KPI (`2.670`, `267.517`) sangat tegas.

- **Keterbacaan (Legibility) & Pemotongan Teks (Truncation):**
- Sub-teks penjelasan di bawah angka kartu statistik pada halaman publik berukuran terlalu kecil dan tipis.

- Pada grafik horizontal **Top 15 SPPG — Beban Siswa**, label sumbu Y di sebelah kiri terpotong dengan elipsis (`Ujungberung Pasanggr...an`, `Cibeunying Kaler Cig...ng`) karena ruang label terlalu sempit.

- Pada grafik **Beban Siswa per Kecamatan** dan **Hasil Analisis Spasial (Blank Spot / Pangan Lokal)**, label sumbu X menggunakan kemiringan (~30–45 derajat) dan tetap terpotong (`Cibeunying K...`, `Babakan Cipar...`), yang memperlambat kecepatan baca pengguna.

- **Angka Tabel:** Penggunaan *font* pada angka tabel sebaiknya mengaktifkan fitur `tabular-nums` (*monospaced numerals*) agar lebar tiap karakter angka identik saat diurutkan.

### C. Warna, Kontras, & Aksesibilitas (WCAG)

- **Harmoni Palet & Identitas Lokal:** Penggunaan warna gelap (*dark slate/navy*) pada dasbor admin dipadukan dengan *watermark* ornamen batik khas Bandung di sudut latar belakang memberikan kesan modern, berwibawa, dan kontekstual tanpa mendistraksi konten utama.

- **Masalah Kontras (WCAG 2.1 AA Compliance):**
- **Kartu ke-4 di Halaman Publik (Light Mode):** Angka `990` (Rute Distribusi) menggunakan warna biru muda pucat di atas latar putih (`#FFFFFF`). Rasio kontrasnya di bawah batas aman **3:1** untuk teks besar, sehingga sulit terbaca oleh pengguna dengan gangguan penglihatan ringan.

- **Teks Sekunder & Label Tabel:** Teks deskripsi di bawah KPI dasbor admin (`Jumlah Sentra Pelayanan Pangan Gizi`) serta nilai sekunder pada tabel (`Kecamatan`, `Kelurahan` di halaman Buruan SAE) menggunakan warna abu-abu gelap di atas latar gelap yang mendekati rasio kritis **< 4.5:1**.

- **Penggunaan Warna Semantik pada Data:**
- **Inkonsistensi Semantik Grafik:** Pada grafik **Top 15 SPPG — Beban Siswa**, bar teratas menggunakan gradasi warna kuning/oranye ke hijau. Padahal pada bagian **Hasil Analisis Spasial** di sebelahnya, beban **Overload (>2.000)** dikodekan dengan warna **Merah**. Di grafik Top 15 SPPG, seluruh dapur tersebut memiliki beban di atas `2.000` (bahkan hampir `3.800`), namun diwarnai hijau dan kuning sehingga menimbulkan ambiguitas persepsi status aman/bahaya.

- **Grafik Beban Siswa per Kecamatan:** Menggunakan gradasi warna pelangi/spektrum (biru muda -> ungu -> magenta -> merah/oranye) untuk data kuantitatif satu dimensi. Dalam visualisasi data, perbedaan hue warna yang drastis menyiratkan kategori yang berbeda, bukan urutan volume.

- **Buta Warna (Colorblindness):** Legenda peta dan indikator hanya mengandalkan titik lingkaran warna (merah, biru, oranye, hijau) tanpa pembeda bentuk ikon, yang menyulitkan penderita *deuteranopia* atau *protanopia*.

### D. Komponen UI & Interaktivitas

- **Tombol & Affordance:**
- Di Hero Section halaman publik, hierarki antara tombol primer (`Lihat Peta Sebaran SPPG`) dan sekunder (`Lihat Statistik Program`) sudah jelas.

- Di Header Publik, ketiadaan tombol akses cepat atau tautan ke dokumentasi API/Open Data membuat salah satu tujuan utama platform (pusat sumber data & API) tersembunyi dari jangkauan publik.

- **Elemen Peta Interaktif (GIS):**
- **Overplotting / Kepadatan Titik:** Ratusan titik biru (Sekolah) dan titik lainnya menumpuk padat di tengah peta Kota Bandung tanpa *marker clustering* pada level *zoom* kota. Hal ini menyebabkan *visual clutter* ekstrem dan menutupi nama jalan/wilayah di bawahnya.

- **Search Bar Peta:** Kotak pencarian (`Cari SPPG, Sekolah, atau Buruan SAE...`) melayang di atas peta dengan kontras garis tepi (*border*) yang agak samar, terutama pada *Light Mode*.

- **Komponen Analitik & Kotak Insight:**
- Kotak rekomendasi otomatis di bawah grafik (`💡 Rekomendasi Spasial`, `⚠️ Prioritas Pengadaan`, `🌿 Sinergi Rantai Pasok`) adalah **fitur UX terbaik** di dasbor ini. Komponen ini langsung menerjemahkan grafik menjadi kesimpulan yang siap dieksekusi (*actionable insight*) bagi pengambil kebijakan.

- Namun, pada tab **Pangan Lokal** (*Stacked Bar Chart*), **tidak ada legenda grafik** yang menjelaskan arti bar warna hijau dan oranye (mana yang mewakili *Buruan SAE* dan mana yang *Pasar Rakyat*).

- **Tabel & Filter (Buruan SAE, Kapasitas, Outlier):**
- *Filter Komoditas* pada halaman **Buruan SAE** memiliki tanda panah kecil (`Sayuran Daun ▸`), yang menimbulkan kebingungan apakah elemen tersebut berupa *filter chip* (klik untuk aktif) atau *dropdown/submenu*.

- Tabel belum dilengkapi fitur **Pagination** (navigasi halaman/jumlah baris per halaman) dan tombol **Export Data (CSV/Excel/GeoJSON)** yang krusial bagi instansi pemerintah maupun publik.

### E. Kesiapan Responsif & Skalabilitas (Mobile & Tablet)

- **Peta Interaktif di Layar Seluler:** Panel legenda yang melayang di kanan atas peta dan *search bar* di tengah atas akan saling bertabrakan atau menutupi lebih dari 50% kanvas peta pada layar ponsel (`width < 768px`). Selain itu, pengguna ponsel rawan terjebak *scroll trap* (saat ingin menggulir halaman ke bawah, jari justru menggeser peta).

- **Tabel Lebar (9 Kolom pada Buruan SAE):** Tabel dengan 9 kolom (`NO` hingga `KOORDINAT`) dipastikan akan pecah atau terpotong pada layar tablet vertikal dan *smartphone* jika hanya mengandalkan *layout* statis.

---

## 2. Ringkasan Audit: Kelebihan, Kelemahan, & Rekomendasi

### Kelebihan / Hal Positif

1. **Kotak Ringkasan Insight Otomatis (Contextual Callouts):** Menyertakan narasi rekomendasi kebijakan tepat di bawah visualisasi data (`Rekomendasi Spasial`, `Prioritas Pengadaan`, `Sinergi Rantai Pasok`) sangat membantu pejabat pemerintah memahami arti data tanpa harus menganalisis grafik secara manual.

2. **Dukungan Dual Theme (Light & Dark Mode):** Halaman publik telah mendukung mode terang dan gelap dengan transisi atmosfer visual yang rapi.

3. **Kejelasan Kartu KPI Kedua di Dasbor Admin:** Baris kedua KPI (`1.72 km`, `5.33 km`, `77 Dapur`, `3 Kecamatan`) dilengkapi *status pill badge* (`Ideal (< 3.0 km)`, `81 Sekolah Perlu Reroute`, `Rasio Beban Kritis`) yang langsung memberikan konteks evaluasi terhadap angka tersebut.

4. **Identitas Visual & Kerapian Login:** Halaman *Admin Access* bersih, fokus, memiliki tombol kembali ke beranda yang jelas, dan diperkaya elemen estetika lokal yang halus.

### Kelemahan & Temuan Masalah

1. **[Peta Publik - Area Tengah]:** Titik sebaran lokasi (*markers*) mengalami *overplotting* parah sehingga peta terlihat penuh sesak dan sulit diklik secara presisi.

2. **[Kartu Statistik Publik - Light Mode, Kartu Ke-4]:** Warna biru muda pada angka `990` (Rute Distribusi) terlalu pucat di atas latar putih (gagal standar kontras WCAG).

3. **[Dasbor Admin - Grafik "Hasil Analisis Spasial" Tab Pangan Lokal]:** Tidak terdapat legenda warna untuk menjelaskan komponen *Stacked Bar Chart* (Hijau vs Oranye).

4. **[Dasbor Admin - Grafik "Top 15 SPPG" & "Beban Siswa per Kecamatan"]:** Penggunaan warna bar tidak selaras dengan aturan warna semantik kapasitas (Merah/Hijau/Kuning), serta nama kecamatan/SPPG banyak yang terpotong (`...`).

5. **[Halaman Buruan SAE, Kapasitas SPPG, & Outlier - Area Tabel]:** Angka-angka di dalam tabel masih rata kiri (*left-aligned*), terdapat banyak sel kosong (`-`) yang mendominasi visual tabel Buruan SAE, serta belum ada kontrol *Pagination* dan tombol *Export*.

6. **[Header Navigasi Publik]:** Belum menampilkan menu untuk **Data Terbuka / API** secara eksplisit sesuai tujuan platform sebagai pusat sumber data dan API.

### Rekomendasi Tindakan / Perbaikan Cepat (Actionable Recommendations)

1. **Terapkan Marker Clustering pada Peta GIS:**
- Gunakan fitur *clustering* (pengelompokan titik menjadi lingkaran angka jumlah klaster saat *zoom out*) pada level kota, dan baru pecah menjadi titik individual saat pengguna melakukan *zoom in* ke level kecamatan/kelurahan.
- Tambahkan bentuk ikon berbeda di dalam pin peta (misal: ikon topi toga untuk sekolah, ikon panci/dapur untuk SPPG, ikon daun untuk Buruan SAE) agar ramah bagi penyandang buta warna.

2. **Perbaiki Kontras Warna & Legenda Grafik:**
- Gelapkan kode warna angka `990` pada *Light Mode* menjadi minimal `#0284C7` (Sky Blue 600) atau `#0369A1` agar rasio kontrasnya lolos uji aksesibilitas.
- Tambahkan **Legend Indikator** (`🟢 Buruan SAE` dan `🟠 Pasar Rakyat`) di pojok kanan atas area kanvas grafik pada tab **Pangan Lokal**.
- Samakan warna bar pada grafik **Top 15 SPPG** menjadi warna merah/oranye tegas karena seluruhnya berada di atas ambang batas *Overload (>2.000)*, dan gunakan satu warna monokromatik (misal gradasi biru) untuk grafik **Beban Siswa per Kecamatan**.

3. **Optimalkan Keterbacaan Label Sumbu Grafik:**
- Lebarkan alokasi ruang kolom label sumbu Y pada grafik **Top 15 SPPG** dari ~20% menjadi 30% lebar kartu agar nama dapur SPPG tidak terpotong elipsis.
- Tambahkan *interactive tooltip* saat kursor diarahkan (*hover*) ke setiap bar grafik.

4. **Standarisasi Tata Letak & Fitur Tabel Data:**
- Ubah perataan teks (*text-align*) menjadi **Rata Kanan (`text-right`)** beserta properti CSS `font-variant-numeric: tabular-nums;` untuk seluruh kolom angka (`BEBAN SISWA`, `JARAK (KM)`, `SKOR DISTRIBUSI`, `WAKTU (MNT)`, `SISWA`).
- Buat baris tabel bersifat interaktif (*clickable row* dengan *hover state*) yang membuka *Side Drawer* untuk melihat detail lengkap tanpa membuat tabel terlalu lebar.
- Tambahkan tombol **`Unduh CSV / Excel`** di sebelah kanan bilah pencarian tabel serta komponen **Pagination** di bagian bawah tabel.

5. **Tambahkan Menu "Open Data / API" di Navigasi Publik:**
- Tambahkan item navigasi `Data & API` pada *Header* halaman publik (`Beranda | Statistik | Pemetaan | Data & API | Kontak`) agar peneliti, pengembang, dan publik dapat langsung mengakses sumber data MBG Kota Bandung.

## Bagian 2 — Dasbor Admin Mode Terang

Audit UI/UX dan Usability pada Bagian 2 ini mengevaluasi tampilan **Mode Terang (Light Mode) dari Dasbor Admin**, yang mencakup modul **Analisis Lanjutan (Blank Spot, Overload SPPG, Rute Kritis)** dan modul **Manajemen Database (SPPG, Sekolah, Buruan SAE, Pasar & Koperasi, serta Modal Form Tambah Data)**.

---

## 1. Evaluasi Berdasarkan 5 Aspek Utama

### A. Hierarki Visual & Tata Letak (Layout & Grid)

- **Pola Navigasi & Struktur Halaman:** Pada halaman **Analisis Lanjutan**, alur informasi dari atas ke bawah sudah sangat terstruktur: *Info Banner* -> *Sub-navigation Pill Cards* (`Blank Spot`, `Overload SPPG`, `Rute Kritis`) -> *Summary KPI Cards* -> *Visualisasi Grafik* -> *Actionable/Detail List*. Pola ini memandu pengambil kebijakan dari gambaran makro langsung menuju titik masalah mikro.

- **Kepadatan Tabel & Pemotongan Informasi Kritis:**
- Pada halaman **Database -> Pasar & Koperasi**, penggunaan tata letak *split-screen* (2 tabel berdampingan dalam satu layar) membuat ruang horizontal tiap tabel sangat sempit. Akibatnya, seluruh nama koperasi terpotong menjadi `KOPERASI KELURA...`. Karena awalan namanya sama semua, **admin sama sekali tidak bisa membedakan koperasi mana yang sedang dilihat** tanpa mengklik tombol Edit satu per satu.

- Pada halaman **Database -> SPPG**, kolom `NAMA SPPG` juga terpotong di bagian akhir (`SPPG Kota Bandung Andir Ca...`, `SPPG Kota Bandung Andir Du...`), sehingga pembeda spesifik unit dapur di bagian ujung nama justru hilang.

- **Hilangnya Konteks Saat Menggulir (Scrolling):** Pada **Tabel Lengkap Status Beban SPPG** (yang memuat 276 baris dalam satu halaman penuh), ketika pengguna menggulir ke bawah, *header* kolom tabel ikut tergulir hilang ke atas. Pengguna harus menebak arti angka `0` dan `-2.494` di bagian bawah tabel tanpa melihat label kolomnya.

### B. Tipografi & Readability

- **Teks Teknis Mentah (`NaN, NaN`):** Pada tabel **Database (SPPG, Sekolah, Buruan SAE)**, data koordinat yang kosong ditampilkan sebagai string teknis mentah **`NaN, NaN`** (*Not a Number*). Bagi pengguna pemerintahan atau staf administrasi non-teknis, istilah pemrograman JavaScript seperti `NaN` terkesan seperti *error/bug* sistem dan menurunkan kredibilitas antarmuka.

- **Tabrakan Label pada Garis Grafik (Text Collision):**
- Pada grafik **Distribusi Beban Siswa per SPPG (Top 20)** dan **Jarak Rute Terjauh per SPPG (Top 15)**, teks keterangan garis batas (`Threshold Kritis`, `Rata-rata`, dan `Threshold`) diletakkan di sebelah kanan dalam area plot dan **menabrak/tertumpuk langsung di atas batang grafik (bar) terakhir**, sehingga sulit dibaca.

- **Keterbacaan Sumbu X & Dual-Axis:**
- Grafik **Top 15 Kecamatan — Rasio Sekolah per SPPG** menggunakan *Dual Y-Axis* (sumbu kiri 0–100, sumbu kanan 0–12) namun **tidak memiliki judul label sumbu (Axis Title)** di sisi kiri maupun kanan. Lebih membingungkan lagi, nilai `Rasio Sek/SPPG` untuk Ujungberung di tabel bawah tertulis **`10.9x`**, tetapi tinggi bar oranyenya di grafik sejajar dengan angka **`75` di sumbu kiri** (yang sebenarnya adalah jumlah sekolah: `76`). Hal ini berisiko menimbulkan salah tafsir data oleh pimpinan kota.

### C. Warna, Kontras, & Aksesibilitas (WCAG)

- **Konsistensi Tema Warna pada Tombol Primer (Database):**
- Tombol aksi utama di pojok kiri atas berubah-ubah warna di setiap tab: Biru Tua (`+ Tambah SPPG`), Hijau Muda (`+ Tambah Sekolah`), Hijau Zamrud (`+ Tambah Buruan SAE`), serta Oranye & Ungu (`+ Tambah Pasar`, `+ Tambah Koperasi`). Meskipun membantu membedakan kategori entitas, warna teks putih di atas tombol hijau muda (`+ Tambah Sekolah`) dan kuning/oranye (`+ Tambah Pasar`) memiliki kontras yang kurang tajam pada layar beresolusi rendah.

- **Indikator Status dan Kontras Latar Terang:**
- Penggunaan *status badge* (`! Koordinat`, `! Kecamatan`, `Lengkap`, `Kritis`, `Waspada`, `Normal`) pada mode terang sudah sangat jelas karena memadukan teks berwarna gelap di atas latar pastel lembut serta dilengkapi ikon simbol (`!`, `✓`, `▲`) yang ramah bagi penderita buta warna.

### D. Komponen UI & Interaktivitas

- **Kartu Peringatan "SPPG Kritis — Tindakan Diperlukan":**
- Desain kartu berwarna merah muda lembut untuk `Ujungberung Pasanggrahan` (`3.619` / `+1.125 dari threshold`) sangat menonjol secara visual. Namun, meskipun berjudul **"Tindakan Diperlukan"**, kartu ini **tidak memiliki tombol aksi (CTA)** sama sekali (seperti tombol `Simulasi Reroute` atau `Lihat Sekolah Terkait`).

- **Fitur Manajemen Database & Bulk Action:**
- Tabel **SPPG** dan **Sekolah** menyediakan *checkbox* di kolom paling kiri (untuk memilih banyak baris sekaligus), namun belum terlihat mekanisme *floating action bar* untuk aksi massal (misal: *Hapus Terpilih*, *Ubah Status*, atau *Export Terpilih*), dan *checkbox* tersebut tiba-tiba hilang pada tab **Buruan SAE** serta **Pasar & Koperasi**.

- Indikator kelengkapan data seperti `[ • ! Koordinat ] [+2]` dan komoditas `[Bunga Kol] [Cabai Rawit] +12` sangat cerdas dalam menghemat ruang tabel, namun pastikan badge `+2` dan `+12` tersebut menampilkan *popover/tooltip* daftar lengkap saat kursor diarahkan (*hover*).

- **Usability pada Modal "Tambah Sekolah":**
- **Input Kecamatan & Kelurahan:** Saat ini menggunakan *text input* biasa (`Ketik nama kecamatan...`). Mengetik nama wilayah secara manual sangat rentan terhadap salah ketik (*typo* seperti `"Cibeunying Kaler"` vs `"Cibeunying kaler"`) yang dapat merusak pengelompokan data spasial dan statistik.

- **Input Latitude & Longitude Manual:** Meminta staf admin mengetik angka koordinat desimal secara manual tanpa bantuan pemilih titik peta (*map pin picker*) atau *auto-geocode* dari alamat akan menyulitkan input data dan berisiko menghasilkan titik koordinat yang meleset.

- **Tidak Ada Tombol Tutup (`X`):** Modal tidak memiliki ikon silang (`X`) di pojok kanan atas untuk menutup jendela secara cepat.

### E. Kesiapan Responsif & Skalabilitas

- **Tabel 10 Kolom tanpa Pagination:** Menampilkan seluruh **`2.670 sekolah`** atau **`276 SPPG`** sekaligus dalam satu halaman tanpa *pagination* atau *virtual scrolling* akan membebani memori peramban (*DOM bloat*) dan membuat halaman terasa berat (*lag*) pada perangkat tablet atau laptop berspesifikasi rendah.

- **Layout Split-Screen Pasar & Koperasi:** Dua tabel yang diletakkan bersebelahan secara horizontal akan sangat sempit pada layar laptop 13 inci ke bawah atau tablet, sehingga harus diubah menjadi sub-tab terpisah atau ditumpuk secara vertikal.

---

## 2. Ringkasan Audit: Kelebihan, Kelemahan, & Rekomendasi

### Kelebihan / Hal Positif

1. **Navigasi Sub-fitur Berbentuk Kartu (Segmented Pill Cards):** Pemilihan mode analisis (`Blank Spot`, `Overload SPPG`, `Rute Kritis`) yang dilengkapi ikon dan sub-deskripsi singkat sangat intuitif dan mudah dipahami.

2. **Audit Kelengkapan Data Otomatis (Data Quality Badges):** Kolom `KELENGKAPAN` pada Database yang langsung menandai baris mana yang kurang koordinat atau kecamatan (`! Koordinat +2`) sangat membantu tim admin menjaga kebersihan *database*.

3. **Kelengkapan Fitur Utilitas Database:** Tersedianya tombol `Export XLSX`, `Import Data`, `Log Impor`, serta `Backup & Restore` di bagian atas halaman Database sangat menjawab kebutuhan operasional instansi pemerintah.

4. **Kejelasan Indikator Selisih Threshold (`VS THRESHOLD`):** Menampilkan angka deviasi langsung (`+1.125` berwarna merah, `-15` berwarna hijau) memudahkan admin melihat seberapa jauh beban suatu dapur melampaui batas aman.

### Kelemahan & Temuan Masalah

1. **[Database - Tab Pasar & Koperasi]:** Nama koperasi terpotong seluruhnya menjadi `KOPERASI KELURA...` akibat tata letak dua tabel bersebelahan yang terlalu sempit.

2. **[Database - Kolom Koordinat di Semua Tab]:** Menampilkan teks error pemrograman `NaN, NaN` untuk data koordinat yang belum diisi.

3. **[Analisis Lanjutan - Grafik "Distribusi Beban Siswa" & "Jarak Rute Terjauh"]:** Label teks garis `Threshold Kritis` dan `Rata-rata` bertabrakan dengan bar grafik paling kanan.

4. **[Analisis Lanjutan - Grafik "Top 15 Kecamatan — Rasio Sekolah"]:** Sumbu ganda (kiri & kanan) tidak memiliki label satuan, serta pemetaan tinggi bar terhadap legenda tidak sinkron dengan angka rasio pada tabel di bawahnya.

5. **[Modal "Tambah Sekolah"]:** Input Kecamatan dan Kelurahan masih berupa ketik manual (*free-text*) yang rawan *typo*, serta tidak ada fitur pilih titik lokasi dari peta untuk mengisi Latitude/Longitude.

6. **[Tabel Status Beban SPPG & Database]:** Menampilkan ratusan hingga ribuan baris sekaligus tanpa *Pagination* dan tanpa *Sticky Header* (judul kolom ikut hilang saat digulir ke bawah).

### Rekomendasi Tindakan / Perbaikan Cepat (Actionable Recommendations)

1. **Ganti Tampilan `NaN, NaN` dengan Empty State yang Ramah Pengguna:**
- Ubah logika *rendering* di *frontend*: jika nilai `latitude` atau `longitude` bernilai `null`, `undefined`, atau `NaN`, tampilkan badge abu-abu **`Belum diatur`** atau tombol tautan kecil **`+ Set Titik`** yang langsung membuka modal edit koordinat.

2. **Perbaiki Tata Letak Tabel "Pasar & Koperasi" dan Pemotongan Nama SPPG:**
- Pisahkan **Pasar (36)** dan **Koperasi (50)** menjadi dua tab terpisah, atau susun secara vertikal (*full-width*) agar nama lengkap `KOPERASI KELURAHAN MERAH PUTIH [NAMA KELURAHAN]` dapat terbaca utuh tanpa terpotong.
- Pada tabel SPPG, hilangkan kata berulang `"SPPG Kota Bandung "` di setiap baris (cukup tampilkan `Andir Campaka 1`, `Andir Dungus Cariang`, dst.) karena konteks halaman sudah jelas berada di lingkup SPPG Kota Bandung.

3. **Sempurnakan Form Modal "Tambah Sekolah":**
- Ubah kolom **Kecamatan** dan **Kelurahan** menjadi **Select Dropdown bertingkat (Cascading Dropdown)** yang memuat daftar resmi 30 Kecamatan dan 151 Kelurahan di Kota Bandung.
- Tambahkan komponen **Mini Map Picker** atau tombol **`Cari Koordinat dari Alamat`** di dekat kolom Latitude/Longitude agar admin cukup mengklik peta untuk mengisi koordinat secara akurat.
- Tambahkan tombol ikon **`✕`** di pojok kanan atas modal.

4. **Rapikan Anotasi dan Label Sumbu pada Grafik Analisis Lanjutan:**
- Pindahkan label `Threshold Kritis (2.494)` ke bagian atas garis di sisi kiri, atau masukkan ke dalam legenda di bawah grafik agar tidak menabrak bar urutan ke-20.
- Tambahkan label vertikal pada kedua sumbu Y di grafik **Top 15 Kecamatan** (Sumbu Kiri: `Jumlah Sekolah`, Sumbu Kanan: `Jumlah Dapur SPPG`) dan sesuaikan label legendanya agar tidak tertukar dengan nilai rasio.

5. **Terapkan Pagination & Sticky Table Header:**
- Batasi tampilan tabel maksimal **10, 25, atau 50 baris per halaman** menggunakan komponen *Pagination* di bagian bawah tabel (terutama untuk data 2.670 sekolah).
- Tambahkan properti CSS `position: sticky; top: 0; background: #FFFFFF; z-index: 10;` pada elemen `<thead>` agar judul kolom tetap terlihat saat admin menggulir tabel yang panjang.

6. **Tambahkan Tombol Aksi pada Kartu "SPPG Kritis":**
- Di sebelah kanan angka `3.619` pada kartu peringatan merah **SPPG Kritis — Tindakan Diperlukan**, tambahkan tombol sekunder **`Lihat Daftar Sekolah ➔`** agar admin dapat langsung menindaklanjuti sekolah mana yang bisa dipindahkan (*reroute*) ke dapur terdekat.

## Bagian 3 — API Keys, Profil Admin, dan Informasi Publik

Audit UI/UX dan Usability pada **Bagian 3 (Bagian Penutup)** ini mencakup modul API Keys & Integrasi Eksternal, Halaman Profil Admin, serta Modal Informasi pada Halaman Publik (Kebijakan Privasi, Dokumentasi Sistem, dan Kontak). Di akhir ulasan ini, saya juga menyertakan **Rangkuman Eksekutif (Executive Summary)** dari keseluruhan Bagian 1 hingga Bagian 3.

---

## 1. Evaluasi Berdasarkan 5 Aspek Utama (Bagian 3)

### A. Hierarki Visual & Tata Letak (Layout & Grid)

- **Halaman API Keys:** Tata letak vertikal 3 tingkat (*Header Callout* -> *Grid 5 Kartu Endpoint* -> *Tabel Daftar API Key Aktif*) sangat rapi, proporsional, dan memanfaatkan lebar penuh layar (*full-width container*) dengan optimal.

- **Ketidakseimbangan Ruang Kosong pada Halaman Profil:**
- Pada halaman **Profil**, kedua kartu (`Info Profil` dan `Ubah Password`) ditempatkan rata kiri dengan lebar hanya sekitar **40–45% dari area konten utama**, menyisakan **lebih dari separuh layar sebelah kanan kosong melompong** (hanya berisi *watermark* batik).

- Hal ini menciptakan ketimpangan beban visual (*visual imbalance*) dibandingkan seluruh halaman dasbor lainnya yang selalu memenuhi *grid* kiri-ke-kanan. Kedua kartu ini seharusnya dapat disusun berdampingan (*2-column layout*: kiri untuk Info Profil & Log Aktivitas, kanan untuk Ubah Password).

- **Bug Tumpukan Lapisan (Z-Index & Sticky Header Collision) pada Halaman Publik:**
- Pada gambar **Kebijakan Privasi, Dokumentasi, dan Kontak**, terlihat bahwa saat pengguna menggulir ke bawah hingga area peta dan footer, *Top Navigation Bar* (`SKB GEO MBG`, `Beranda`, `Statistik`, `Dasbor Admin`) bersifat *sticky* namun **tidak memiliki latar belakang solid atau efek *backdrop-blur***.

- Akibatnya, tombol biru **`Dasbor Admin`** dan teks menu navigasi **menabrak langsung kotak legenda peta** di pojok kanan atas, serta ikut meredup di bawah *backdrop overlay* hitam saat modal terbuka.

### B. Tipografi & Readability

- **Penggunaan Font Monospace pada Halaman API:** Penggunaan huruf *monospace* pada blok *header* (`X-API-KEY: <KUNCI_ANDA>`), *path endpoint* (`/api/v1/integration/sppg`), dan *prefix* kunci (`mbg_3a4edfb3...`) sudah sangat tepat dan sesuai dengan standar *Developer Experience (DX)*.

- **Tipografi di Dalam Modal Publik:**
- Ukuran judul modal (`Kebijakan Data & Privasi`, `Dokumentasi Sistem MBG`, `Kontak & Informasi Resmi`), jarak antar-paragraf, dan penggunaan *bullet points* tebal (`• Peta Interaktif: ...`) sangat nyaman dibaca dan tidak membebani mata pengunjung.

### C. Warna, Kontras, & Aksesibilitas (WCAG)

- **Kontras Kartu Endpoint API:** Blok kode berwarna biru gelap/hitam (`#0F172A`) dengan teks putih di dalam kartu abu-abu muda memberikan kontras yang sangat tajam (**> 12:1**), memudahkan pengembang membaca URL *endpoint*.

- **Kontras Teks pada Tombol Aksi Berbahaya (Destructive Actions):** Pada tabel **Daftar API Key Aktif**, tombol `Regenerate` (kuning/oranye) dan `Revoke` (merah) ditampilkan sebagai teks tanpa latar belakang. Warna kuning/oranye pada teks `Regenerate` di atas latar putih memiliki kontras yang agak rendah dan kurang tegas batas area kliknya.

### D. Komponen UI & Interaktivitas

- **Developer Experience (DX) pada Halaman API Keys:**
- **Ketiadaan Tombol "Copy to Clipboard":** Pada 5 kartu *Endpoint Integrasi* (`/api/v1/integration/sppg`, dll.) maupun pada *header* `X-API-KEY`, **tidak terdapat ikon tombol salin (*Copy icon*)**. Pengembang harus mengeblok teks URL secara manual untuk menyalinnya.

- **Ketiadaan Informasi *Base URL*:** Kartu hanya menampilkan *relative path* (`/api/v1/integration/...`) tanpa mencantumkan *Base Domain URL* (misal: `[https://api.mbg-bandung.go.id](https://api.mbg-bandung.go.id)`).

- **Halaman Profil Admin:**
- **Profil Bersifat Statis (Read-Only):** Kolom `NAMA LENGKAP` menampilkan tanda strip `—`, tetapi **tidak ada tombol `Edit Profil`** atau *input field* untuk mengisi/mengubah nama lengkap tersebut.

- **Indikator Kekuatan Password:** Pada form `Ubah Password`, baru terdapat *placeholder* `Minimal 8 karakter`, namun belum dilengkapi indikator kekuatan kata sandi (*password strength meter*) atau *checklist* validasi secara *real-time*.

- **Kesenjangan Konten Modal "Dokumentasi" vs Tujuan Platform:**
- Dalam konteks awal, website ini bertujuan menjadi **"pusat sumber data dan API untuk MBG Kota Bandung"** bagi masyarakat dan pemkot. Namun, ketika pengunjung publik mengklik tautan **`Dokumentasi`** di *footer*, modal yang muncul (`Dokumentasi Sistem MBG`) ternyata hanya berisi 3 kalimat ringkasan fitur (bukan dokumentasi teknis API, skema atribut data, atau portal unduh dataset terbuka). Bahkan di dalam modal tersebut tertulis fitur *"Kapasitas SPPG"* dan *"Analisis Lanjutan"* yang sebenarnya hanya ada di dalam Dasbor Admin, bukan di halaman publik.

### E. Kesiapan Responsif & Skalabilitas

- **Grid 5 Kartu Endpoint API:** Baris yang memuat 5 kartu *endpoint* secara horizontal (`Dapur / SPPG` hingga `Buruan SAE`) akan menjadi terlalu sempit pada layar laptop kecil (1280px ke bawah) dan menyebabkan teks URL `/api/v1/integration/buruan-sae` terpotong jika tidak menggunakan `CSS Grid auto-fit / minmax` yang otomatis melipat kartu menjadi 2 atau 3 kolom.

- **Ukuran Modal Publik:** Lebar modal (`max-width: ~480px`) dengan posisi di tengah layar sudah sangat aman dan langsung kompatibel untuk tampilan *tablet* maupun *mobile*.

---

## 2. Ringkasan Audit Bagian 3: Kelebihan, Kelemahan, & Rekomendasi

### Kelebihan / Hal Positif

1. **Antarmuka Manajemen API yang Bersih & Modern:** Struktur halaman API Keys sangat jelas, sudah dilengkapi *badge* metode HTTP (`GET`), status `Aktif (Read-Only)`, tautan ke spesifikasi `OpenAPI v1.0`, serta pencatatan waktu `Terakhir Digunakan` yang krusial untuk audit keamanan.

2. **Desain Modal Publik yang Ringkas & Fokus:** Ketiga modal informasi di halaman publik memiliki *padding*, sudut membulat (*border-radius*), dan hierarki tipografi yang bersih serta dilengkapi tombol tutup (`✕`) yang jelas.

3. **Visibilitas Role & Status Admin:** Penggunaan *avatar badge* dan label `ADMIN` yang konsisten di *header* maupun kartu profil memberikan kepastian identitas pengguna yang sedang aktif.

### Kelemahan & Temuan Masalah

1. **[Header Halaman Publik saat Scroll / Modal Aktif]:** Navigasi atas yang transparan bertabrakan dengan kartu legenda peta di kanan atas (tombol `Dasbor Admin` menimpa teks legenda peta).

2. **[Halaman API Keys - Kartu Endpoint]:** Tidak ada tombol sekali klik untuk menyalin URL endpoint (*Copy button*) dan belum menampilkan *Base URL* server.

3. **[Halaman Profil]:** Tata letak hanya terpusat di sisi kiri (40% layar) sehingga sisi kanan terlihat kosong, serta `Nama Lengkap` yang kosong (`—`) tidak memiliki tombol untuk diedit.

4. **[Modal "Dokumentasi Sistem MBG" di Halaman Publik]:** Kontennya terlalu singkat dan mencantumkan fitur internal admin, serta belum menyediakan akses/tautan ke Dokumentasi API Publik atau Unduh Data Terbuka (Open Data).

### Rekomendasi Tindakan / Perbaikan Cepat (Actionable Recommendations)

1. **Perbaiki Sticky Header pada Halaman Publik:**
- Berikan latar belakang semi-transparan dengan efek kaca buram (`background: rgba(255, 255, 255, 0.85); backdrop-filter: blur(12px); border-bottom: 1px solid #E2E8F0;`) pada `<header>` halaman publik, serta pastikan `z-index` modal overlay berada di atas seluruh elemen halaman (termasuk *header*).

2. **Tingkatkan Developer Experience (DX) di Halaman API Keys:**
- Tambahkan ikon **`📋 Copy`** di sebelah kanan setiap kotak hitam URL `/api/v1/integration/...` yang memunculkan notifikasi kecil (*toast*: `"Endpoint berhasil disalin!"`) saat diklik.
- Cantumkan informasi **Base URL** di samping judul daftar endpoint.
- Berikan *border* atau latar lembut berbentuk *button pill* pada aksi `Regenerate` dan `Revoke` serta pastikan keduanya memunculkan **Modal Konfirmasi** sebelum dieksekusi agar admin tidak sengaja mematikan integrasi sistem luar.

3. **Optimalkan Tata Letak & Fungsi Halaman Profil:**
- Ubah *layout* halaman Profil menjadi **2 kolom berdampingan** (Kolom Kiri: Kartu Profil + tombol `Edit Nama Lengkap`; Kolom Kanan: Kartu Form `Ubah Password`) agar ruang layar termanfaatkan secara seimbang.

4. **Lengkapi Modal "Dokumentasi Sistem MBG" dengan Akses Open Data/API:**
- Tambahkan tombol sekunder di bagian bawah modal Dokumentasi publik, misalnya **`📖 Buka Dokumentasi OpenAPI (Swagger)`** atau **`📥 Unduh Dataset Publik (CSV/GeoJSON)`**, sehingga fungsi website sebagai pusat sumber data dan API benar-benar dapat diakses oleh masyarakat/peneliti dari halaman depan.

---

## 3. Rangkuman Prioritas Utama (Top 5 Action Plan Keseluruhan Sistem)

Jika tim pengembang dan desainer Anda ingin melakukan perbaikan bertahap (*sprint*), berikut adalah **5 urutan prioritas paling berdampak** dari Bagian 1, 2, dan 3:

1. **[P1 - Kritis UX & Fungsional] Peta GIS & Tabel Data Utama:** Terapkan *Marker Clustering* pada peta publik agar tidak menumpuk, tambahkan *Pagination* + *Sticky Header* pada tabel ribuan baris, dan ganti teks error `NaN, NaN` menjadi status `Belum diatur`.

2. **[P2 - Akurasi Visualisasi Data] Perbaikan Grafik & Legenda:** Tambahkan legenda pada *Stacked Bar Chart* Pangan Lokal, perbaiki label garis *Threshold* yang menabrak grafik, perlebar ruang label nama SPPG/Kecamatan yang terpotong (`...`), dan selaraskan warna semantik beban *Overload* (Merah).

3. **[P3 - Kerapian Tabel & Kontras WCAG] Standarisasi Tabel & Warna:** Ratakan ke kanan (*right-align*) seluruh kolom angka pada semua tabel, pisahkan tampilan *split-screen* tabel Pasar & Koperasi agar nama koperasi tidak terpotong, dan perbaiki kontras angka biru muda pada *Light Mode*.

4. **[P4 - Pencegahan Error Input] Penyempurnaan Form Database:** Ubah input ketik manual Kecamatan/Kelurahan pada modal *Tambah Sekolah* menjadi *Dropdown* resmi Kota Bandung, serta tambahkan pemilih titik peta (*Map Picker*) untuk pengisian koordinat.

5. **[P5 - Polish & Aksesibilitas API] Header Publik & Fitur Developer:** Berikan latar *blur* pada *sticky header* publik agar tidak menabrak legenda peta, tambahkan tombol *Copy URL* di halaman API Keys, dan buka akses tautan Dokumentasi API/Open Data di halaman publik.
