# Sistem Informasi Spasial & Pemantauan Makan Bergizi Gratis (MBG) Kota Bandung

Sistem Informasi Spasial dan Pemantauan MBG Kota Bandung adalah platform berbasis web untuk visualisasi spasial, analisis distribusi pangan, dan manajemen titik Satuan Pelayanan Pemenuhan Gizi (SPPG) serta Sekolah Sasaran di Kota Bandung.

---

## 🚀 Fitur Utama

- 🗺️ **Visualisasi Spasial Interaktif**: Peta berbasis MapLibre GL & OpenStreetMap (CartoDB tiles) dengan dukungan layer SPPG, Sekolah Sasaran, Buruan SAE, Pasar Tradisional, Koperasi, dan Choropleth Peta Kerentanan Pangan (FSVA).
- 📊 **Dashboard Analitik & Matriks**: Statistik real-time total SPPG, total sasaran siswa, jumlah porsi harian, dan rasio distribusi per kelurahan/kecamatan.
- 🔐 **Autentikasi & Keamanan RBAC**: Proteksi berbasis JWT Access/Refresh Token dengan 5 tingkatan peran (*Super Admin*, *Admin*, *Editor*, *Kepala SPPG*, *Guest*) dan sistem pencabutan token (`token_blacklist`).
- 📁 **Engine Bulk Import/Export Excel V2**: Unggah massal data SPPG dan Sasaran dari file Excel (`.xlsx`) berformat *merged-cell* dengan validasi bertingkat dan *audit logging*.
- 🛠️ **Manajemen Pengguna & Log Audit**: Manajemen akun pengguna, reset kata sandi, mandat penggantian sandi saat pertama kali login (`is_first_login`), serta audit trail riwayat perubahan data.

---

## 🛠️ Stack Teknologi

- **Frontend**: React 19, Vite 7, MapLibre GL 4.7, React Map GL, Deck.GL, Turf.js, Recharts, Tailwind CSS.
- **Backend**: Node.js, Express.js 4.18, PostgreSQL (Supabase / Local), JWT, Bcrypt, ExcelJS, Multer, Helmet.
- **Database**: PostgreSQL 15+ dengan relasi Spasial GeoJSON & Indexing B-Tree.
- **Container & Deployment**: Docker (Docker Compose), Cloudflare Tunnel (`cloudflared`), Cloudflare Pages (Frontend SPA).

---

## ⚡ Panduan Memulai (Quick Start)

### 1. Prasyarat
- Node.js versi `v18.x` atau lebih baru (atau **Docker & Docker Compose** untuk backend)
- PostgreSQL 15+ (Local atau Cloud Supabase)
- Git & npm

### 2. Instalasi Dependensi
```bash
# Clone repository
git clone https://github.com/DavinChr/ProyekDataScience.git
cd ProyekDataScience

# Install dependensi Frontend & Backend
npm install
cd server
npm install
cd ..
```

### 3. Konfigurasi Environment Variables
Salin template `.env.example` ke `.env` pada folder root dan folder `server/`:

```bash
# Backend Config
cp server/.env.example server/.env

# Frontend Config
cp .env.example .env
```

Sesuaikan variabel `DATABASE_URL`, `JWT_SECRET`, dan `ALLOWED_ORIGINS` di `server/.env`.

### 4. Eksekusi Migrasi Database
```bash
cd server
npm run migrate
cd ..
```

### 5. Menjalankan Server (Development / Docker)

- **Pengembangan Lokal (Local Dev)**:
  ```bash
  npm run dev:full
  ```
  Akses aplikasi di browser pada: `http://localhost:5173`

- **Backend via Docker (Self-Hosted Ubuntu Server)**:
  ```bash
  cd server
  docker compose up -d --build
  ```

---

## 📚 Dokumentasi Proyek (`docs/`)

Seluruh dokumentasi teknis, arsitektur, API, dan manual penggunaan tersedia pada direktori `docs/`:

1. 📄 **[Executive Summary](file:///d:/KULIAH/Sem7/ProDS/ProyekDataScience/docs/1_Executive_Summary.md)** — Ringkasan eksekutif latar belakang dan tujuan sistem MBG Bandung.
2. 📄 **[Architecture and Database](file:///d:/KULIAH/Sem7/ProDS/ProyekDataScience/docs/2_Architecture_and_Database.md)** — Spesifikasi arsitektur sistem, skema DDL PostgreSQL, ERD, dan struktur relasi data.
3. 📄 **[System Requirement Specification](file:///d:/KULIAH/Sem7/ProDS/ProyekDataScience/docs/3_System_Requirement_Specification.md)** — Kebutuhan fungsional dan non-fungsional sistem.
4. 📄 **[Dokumentasi Teknis Sistem](file:///d:/KULIAH/Sem7/ProDS/ProyekDataScience/docs/4_Dokumentasi_Teknis_Sistem.md)** — **(UTAMA)** Dokumentasi teknis sistem lengkap berisikan 14 bab: arsitektur source code, dependensi, environment, peta OpenStreetMap/MapLibre, API, struktur direktori, autentikasi JWT, RBAC, build & deployment, logging, backup/restore, troubleshooting, pemeliharaan, dan pembaruan versi.
5. 📄 **[API Documentation](file:///d:/KULIAH/Sem7/ProDS/ProyekDataScience/docs/4_API_Documentation.md)** — Referensi ringkas REST API endpoints.
6. 📄 **[Installation and Deployment Guide](file:///d:/KULIAH/Sem7/ProDS/ProyekDataScience/docs/5_Installation_and_Deployment.md)** — Panduan instalasi lokal dan deployment ke Railway & Cloudflare Pages.
7. 📄 **[Manual Book](file:///d:/KULIAH/Sem7/ProDS/ProyekDataScience/docs/6_Manual_Book.md)** — Panduan penggunaan aplikasi untuk pengguna akhir dan administrator.
8. 📄 **[Test Case Quality Summary](file:///d:/KULIAH/Sem7/ProDS/ProyekDataScience/docs/7_Test_Case_Quality_Summary.md)** — Ringkasan pengujian kualitas dan skenario test case.
9. 📄 **[Technical Design and Risk Analysis](file:///d:/KULIAH/Sem7/ProDS/ProyekDataScience/docs/8_Technical_Design_and_Risk_Analysis.md)** — Analisis risiko teknis dan mitigasi arsitektur.
10. 📄 **[Data Science and Analytics Report](file:///d:/KULIAH/Sem7/ProDS/ProyekDataScience/docs/9_Data_Science_and_Analytics_Report.md)** — Laporan analitik data science dan pemodelan FSVA.

---

---

## 📜 Lisensi & Tim Pengembang

Hak Cipta © 2026 Tim Data Science MBG Kota Bandung.  
Dikembangkan untuk mendukung Program Makan Bergizi Gratis (MBG) Kota Bandung.

---

## 🗒️ Version History / Changelog

### v2.1.0 — Perbaikan Bug Major & Stabilisasi Produksi (10 September 2026)

**🐛 Perbaikan Bug Backend**

- **[Fix] Data hilang saat Add/Edit (SPPG, Sekolah, Pasar, Koperasi, Buruan SAE)**:
  - `SPPGController` & `SPPGService`: field `nama_yayasan`, `email_kepala`, `nohp_kepala` kini diteruskan saat create dan update.
  - `SasaranController` & `SasaranService`: field `tanggal_pemberian` dan `isactive` kini diteruskan saat create dan update.
  - Semua operasi CRUD kini secara eksplisit memetakan dan menyimpan `id_kelurahan` ke basis data PostgreSQL.
- **[Fix] Komoditas Buruan SAE tidak tersimpan** (`LocationMutationController`):
  - Penyimpanan komoditas diperbaiki dari tabel `buruan_sae_komoditi` (tidak ada) ke relasi junction table yang benar: `bahan_baku` + `buruan_sae_bahan_baku`.
  - Normalisasi penerimaan payload komoditas (`komoditi` / `nama`, `rata2produksi` / `total`).
  - Update Buruan SAE kini memperbarui daftar komoditas (hapus lama, simpan baru) dalam satu transaksi atomik.
- **[Fix] Export/Import Excel V3.0 Template** (`excel.js`, `ExcelService`, `LocationRepository`):
  - File hasil export kini menghasilkan 4 sheet aktif (`Distribusi`, `Buruan_Sae`, `Pasar`, `Koperasi`) + 1 sheet tersembunyi (`Metadata`) sehingga 100% kompatibel dijadikan acuan template import resmi.
  - Ditambahkan endpoint khusus `/api/import/template` untuk mengunduh format template resmi V3.0.
- **[Fix] Bulk Delete gagal di server** (`SasaranRepository`, `SPPGRepository`):
  - Ditambahkan fungsi parameterized `bulkSoftDelete(ids)` menggunakan `ANY($1::int[])` di `SasaranRepository` dan `SPPGRepository`.
  - Ditambahkan endpoint dan handler `bulkDeleteSasaran` dan `bulkDeleteSPPG` di layer Service dan Controller.
- **[Fix] Backup/Restore tidak berfungsi di Railway** (`BackupService`):
  - Penyimpanan snapshot dipindahkan dari filesystem lokal (ephemeral di cloud Railway) ke tabel `system_backups` di PostgreSQL menggunakan format JSONB.
  - Super Admin kini dapat melihat dan merestore snapshot yang dibuat oleh Admin manapun.
  - Logika restore ditingkatkan menggunakan `ON CONFLICT DO UPDATE` untuk seluruh entitas termasuk `buruan_sae_bahan_baku`.
- **[Fix] Ubah Password — verifikasi password lama** (`AuthController`, `AuthService`, `AuthRepository`):
  - Password lama kini diverifikasi menggunakan bcrypt sebelum perubahan disimpan.
  - Jika tidak cocok, dikembalikan pesan error `"Password lama tidak sesuai"` (HTTP 401).

**🐛 Perbaikan Bug Frontend**

- **[Fix] Data Buruan SAE — sumber data & konsistensi** (`DataWarehouse.jsx`):
  - `buruanSaeData` kini 100% bersumber dari PostgreSQL; ketergantungan pada CSV statis `buruan_sae.csv` dihapus tuntas.
  - Status kelengkapan data (`keterangan`) dihitung dinamis dan akurat: `LENGKAP`, `TITIK KOORDINAT BELUM`, `KOMODITAS BELUM`, `BELUM LENGKAP`.
  - Kompatibilitas field ditambahkan (`namaKelom`, `komoditas`, `rw`, `tahun`, `penyuluh`).
- **[Fix] Tabel Menu Database & Visualisasi Komoditas** (`AdminDashboard.jsx`):
  - Tabel Buruan SAE kini menampilkan daftar komoditas dalam bentuk tag/badge elegan (bukan sekadar jumlah jenis).
  - Kolom Kelurahan kini ditampilkan di seluruh tabel Menu Database (SPPG, Sekolah, Buruan SAE, Pasar, Koperasi).
  - Search filter terpadu kini dapat mencari berdasarkan Nama, Kecamatan, Kelurahan, dan Komoditas.
  - Ditambahkan tombol "Template Excel" berdampingan dengan tombol "Import Data".
- **[Fix] Form Modal Add/Edit Data** (`AdminDashboard.jsx`):
  - Resolusi otomatis `id_kelurahan` dari nama Kelurahan & Kecamatan.
  - Dukungan multi-komoditas dengan filter kategori (`Sayuran`, `Buah`, `Ternak/Ikan`, dll.) dan input kuantitas non-negatif.
  - Penggunaan `SPPGCombobox` untuk relasi sekolah ke SPPG.
- **[Fix] Tombol toggle password hilang saat focus** (`ProfilePage.jsx` & `LoginPage.jsx`):
  - Setiap field password (Lama, Baru, Konfirmasi) memiliki state toggle show/hide yang independen.
  - Dihapus: manipulasi `onFocus`/`onBlur` `Object.assign` yang menyebabkan tombol toggle hilang/rusak.
  - Pada halaman login pertama (`LoginPage.jsx`), field konfirmasi kata sandi baru kini memiliki tombol toggle sendiri.
- **[Fix] Modal Overlay Tertutup Header / Sticky Nav** (`StatusTablePage.jsx`, `UserManagementPage.jsx`, `AdminDashboard.jsx`):
  - Seluruh modal konfirmasi dan form dialihkan ke `document.body` menggunakan React `createPortal` dengan z-index `z-[9999]`.

### v2.0.0 — Rilis Produksi Awal
- Sistem informasi spasial MBG Kota Bandung versi pertama.
- Fitur: peta interaktif, CRUD data lokasi, import/export Excel, manajemen pengguna RBAC, backup & restore.

