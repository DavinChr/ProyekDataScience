# 📋 Skenario UAT — MBG Bandung Dashboard
### User Acceptance Testing · Perspektif Pengguna Akhir

> **UAT ≠ Technical Testing.** UAT memvalidasi bahwa sistem melakukan *apa yang diharapkan pengguna*, bukan hanya *apa yang ditulis developer*.
>
> Dokumen ini digunakan oleh **penguji non-teknis** (staf DKPP, kepala dapur, admin kantor). Tidak perlu memahami kode. Cukup ikuti langkah-langkah di setiap skenario.

---

## Panduan Penguji

| Simbol | Artinya |
|---|---|
| 🟢 **LULUS** | Aplikasi merespons sesuai harapan |
| 🔴 **GAGAL** | Ada perbedaan dari yang diharapkan — catat di kolom catatan |
| ⚠️ **Peringatan** | Berfungsi, tapi ada hal yang perlu dicatat |
| 📝 **Langkah** | Tindakan yang harus dilakukan penguji |

**Sebelum mulai:**
- Buka browser Chrome/Firefox versi terbaru
- Pastikan koneksi internet stabil
- Siapkan file `Data_Import_Dummy.xlsx` untuk pengujian impor

---

## UAT-01 · Halaman Publik Beranda (Semua Pengguna)

> **Siapa yang menguji**: Masyarakat umum / tamu / siapapun
> **URL**: `https://mbg-bandung.unpar.ac.id` (atau URL saat ini https:/mbg-bandung.pages.dev)

### Skenario 01-A: Tampilan Beranda Terbuka Tanpa Login

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Buka URL beranda di browser | Halaman beranda tampil lengkap, tidak ada pesan error | 🟢 / 🔴 |
| 2 | Lihat bagian atas halaman (Hero Banner) | Terlihat judul program MBG dan gambar/banner yang sesuai | 🟢 / 🔴 |
| 3 | Scroll ke bawah ke bagian statistik | Terlihat angka-angka KPI: Total SPPG, Sekolah, Porsi/hari | 🟢 / 🔴 |
| 4 | Lihat bagian peta | Peta interaktif muncul, ada titik-titik lokasi SPPG di wilayah Bandung | 🟢 / 🔴 |
| 5 | Klik salah satu titik di peta | Muncul popup informasi singkat tentang SPPG tersebut | 🟢 / 🔴 |
| 6 | Scroll ke paling bawah (Footer) | Informasi kontor/instansi tersedia, tidak ada error | 🟢 / 🔴 |

**Kriteria LULUS**: Semua 6 langkah menunjukkan 🟢

### Skenario 01-B: Navigasi Peta (Filter & Layer)

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Di bagian peta, cari tombol filter atau layer | Tersedia tombol untuk mengganti tampilan peta | 🟢 / 🔴 |
| 2 | Klik marker lokasi SPPG di peta | Muncul panel informasi SPPG di sisi kiri/kanan peta | 🟢 / 🔴 |
| 3 | Zoom in ke area tertentu | Peta zoom mulus, titik-titik lokasi tetap terlihat | 🟢 / 🔴 |
| 4 | Zoom out ke tampilan seluruh Bandung | Semua titik SPPG terlihat dalam satu tampilan | 🟢 / 🔴 |

**Catatan penguji**: _______________________________________________

---

## UAT-02 · Login & Pengelolaan Sesi (Semua Role)

> **Siapa yang menguji**: Admin, Editor, Kepala SPPG, Guest
> **URL**: `https:/mbg-bandung.pages.dev/dapur-admin`

### Skenario 02-A: Login Normal

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Buka halaman `/dapur-admin` | Tampil form login (username & password) | 🟢 / 🔴 |
| 2 | Masukkan username `admin`, password `changepass123` → klik Login | Diarahkan ke halaman dashboard admin | 🟢 / 🔴 |
| 3 | Lihat sudut kanan atas dashboard | Terlihat nama/username akun yang sedang login dan role-nya | 🟢 / 🔴 |
| 4 | Refresh halaman (F5) | Tetap login, tidak kembali ke halaman login | 🟢 / 🔴 |

**Kriteria LULUS**: Semua 4 langkah 🟢

### Skenario 02-B: Login dengan Kredensial Salah

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Di form login, masukkan username benar tapi password salah | Muncul pesan error "password salah" atau sejenisnya | 🟢 / 🔴 |
| 2 | Coba login dengan username yang tidak ada | Muncul pesan error yang informatif | 🟢 / 🔴 |
| 3 | Kosongkan kedua field, klik Login | Muncul pesan validasi "wajib diisi" atau form tidak terkirim | 🟢 / 🔴 |

### Skenario 02-C: First Login — Ganti Password Wajib

> *Digunakan saat ada akun baru pertama kali login*

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Login dengan akun baru yang diberikan admin | Muncul halaman/modal "Ganti Password" — tidak langsung masuk dashboard | 🟢 / 🔴 |
| 2 | Masukkan password baru yang kuat (min. 8 karakter, kombinasi huruf+angka) | Form menerima input password baru | 🟢 / 🔴 |
| 3 | Klik "Simpan" atau "Ganti Password" | Berhasil, diarahkan ke dashboard | 🟢 / 🔴 |
| 4 | Logout, login ulang dengan password lama (sebelum diganti) | Ditolak — tidak bisa masuk dengan password lama | 🟢 / 🔴 |
| 5 | Login dengan password baru | Berhasil masuk | 🟢 / 🔴 |

**Catatan penguji**: _______________________________________________

### Skenario 02-D: Logout

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Saat di dashboard, cari tombol Logout | Tombol Logout tersedia | 🟢 / 🔴 |
| 2 | Klik Logout | Diarahkan kembali ke halaman login | 🟢 / 🔴 |
| 3 | Coba kembali ke URL dashboard (`/admin`) dengan tombol Back browser | Diarahkan ke login, tidak bisa masuk tanpa login ulang | 🟢 / 🔴 |

---

## UAT-03 · Dashboard Utama & Grafik Analitik (Admin, Editor, Kepala, Guest)

> **Siapa yang menguji**: Semua role yang sudah login

### Skenario 03-A: KPI Cards

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Login dan buka halaman Dashboard | Terlihat 4 kartu KPI: Total SPPG, Total Sekolah, Total Porsi/Hari, Sekolah Outlier | 🟢 / 🔴 |
| 2 | Catat angka di kartu "Total SPPG" | Angka tampil, bukan kosong atau "—" | 🟢 / 🔴 |
| 3 | Catat angka di kartu "Total Porsi/Hari" | Angka tampil dalam format ribuan (contoh: 12.345) | 🟢 / 🔴 |

**Data yang dicatat penguji:**
- Total SPPG: ______
- Total Sekolah: ______
- Total Porsi/Hari: ______
- Sekolah Outlier: ______

### Skenario 03-B: Grafik Dashboard

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Lihat grafik "Top 15 SPPG — Beban Siswa" | Grafik batang horizontal tampil, ada nama SPPG di kiri | 🟢 / 🔴 |
| 2 | Arahkan cursor ke salah satu batang di grafik | Muncul tooltip dengan info detail (nama, jumlah siswa) | 🟢 / 🔴 |
| 3 | Lihat grafik "Efisiensi vs Jarak Optimal" | Grafik scatter plot tampil, ada titik-titik data | 🟢 / 🔴 |
| 4 | Lihat grafik "Beban Siswa per Kecamatan" | Grafik batang vertikal tampil, ada nama kecamatan | 🟢 / 🔴 |
| 5 | Lihat grafik "Proporsi Porsi per Jenjang Pendidikan" | Pie chart tampil dengan label persentase | 🟢 / 🔴 |

### Skenario 03-C: Statistik Tambahan

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Lihat baris statistik di bawah grafik | Ada data: Avg Jarak (km), Threshold Outlier, Avg Indeks Macet, Relasi Aktif | 🟢 / 🔴 |
| 2 | Pastikan semua angka tampil, bukan kosong | Tidak ada field yang bernilai "undefined" atau kosong | 🟢 / 🔴 |

**Catatan penguji**: _______________________________________________

---

## UAT-04 · Manajemen Database SPPG (Admin & Editor)

> **Siapa yang menguji**: Admin, Editor (catatan: Editor tidak bisa delete)
> **Data uji**: Gunakan nama "SPPG UAT Test" untuk semua pengujian

### Skenario 04-A: Melihat Daftar SPPG

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Di dashboard, buka tab/menu Database (atau tab SPPG) | Tabel daftar SPPG tampil dengan kolom: Nama, Kecamatan, Kelurahan, Kepala | 🟢 / 🔴 |
| 2 | Scroll tabel ke bawah | Data SPPG tampil berurutan, ada pagination | 🟢 / 🔴 |
| 3 | Ketik nama SPPG di kolom pencarian | Tabel otomatis filter sesuai kata kunci | 🟢 / 🔴 |
| 4 | Hapus kata kunci pencarian | Semua data SPPG kembali tampil | 🟢 / 🔴 |

### Skenario 04-B: Tambah SPPG Baru

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Klik tombol "+ Tambah" atau "+ SPPG" | Muncul form/modal tambah SPPG | 🟢 / 🔴 |
| 2 | Isi field "Nama": `SPPG UAT Test` | Field menerima input | 🟢 / 🔴 |
| 3 | Isi field "Alamat": `Jl. Test No. 1, Bandung` | Field menerima input | 🟢 / 🔴 |
| 4 | Pilih Kecamatan dari dropdown/autocomplete | Kecamatan berhasil dipilih | 🟢 / 🔴 |
| 5 | Klik "Simpan" | Modal menutup, SPPG baru muncul di tabel | 🟢 / 🔴 |
| 6 | Cari "UAT Test" di pencarian | SPPG yang baru dibuat ditemukan | 🟢 / 🔴 |

### Skenario 04-C: Edit SPPG

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Temukan "SPPG UAT Test" di tabel, klik tombol Edit (pensil/✏️) | Muncul form dengan data SPPG yang sudah terisi | 🟢 / 🔴 |
| 2 | Ubah nama menjadi "SPPG UAT Test (Diperbarui)" | Field nama berubah | 🟢 / 🔴 |
| 3 | Klik "Simpan" | Modal menutup, nama SPPG di tabel sudah berubah | 🟢 / 🔴 |

### Skenario 04-D: Validasi Form (Wajib Diisi)

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Buka form Tambah SPPG, biarkan Nama kosong | — | — |
| 2 | Klik "Simpan" | Muncul pesan error "Nama SPPG wajib diisi" atau sejenis | 🟢 / 🔴 |
| 3 | Isi Nama tapi kosongkan Alamat, klik Simpan | Muncul pesan error "Alamat wajib diisi" | 🟢 / 🔴 |
| 4 | Isi Latitude dengan angka di luar range Bandung (misal: `0.0`) | Muncul peringatan "Koordinat di luar wilayah Kota Bandung" | 🟢 / 🔴 |

### Skenario 04-E: Hapus SPPG (Admin Only)

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Temukan "SPPG UAT Test" di tabel, klik tombol Hapus (🗑️) | Muncul konfirmasi dialog "Apakah yakin menghapus?" | 🟢 / 🔴 |
| 2 | Klik "Batal" pada dialog konfirmasi | Dialog menutup, data tidak terhapus | 🟢 / 🔴 |
| 3 | Klik Hapus lagi, kali ini klik "Konfirmasi/Ya" | SPPG hilang dari tabel | 🟢 / 🔴 |

**Catatan penguji**: _______________________________________________

---

## UAT-05 · Manajemen Database Sekolah (Admin & Editor)

### Skenario 05-A: Melihat & Mencari Sekolah

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Buka tab "Sekolah" di database | Tabel daftar sekolah tampil | 🟢 / 🔴 |
| 2 | Cari nama sekolah tertentu | Filter berfungsi, hasil relevan tampil | 🟢 / 🔴 |
| 3 | Lihat kolom "SPPG" | Setiap sekolah terhubung ke nama SPPG pengirim | 🟢 / 🔴 |
| 4 | Lihat kolom "Jumlah Siswa/Porsi" | Ada angka, bukan kosong | 🟢 / 🔴 |

### Skenario 05-B: Tambah Sekolah Baru

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Klik "+ Tambah Sekolah" | Form tambah sekolah terbuka | 🟢 / 🔴 |
| 2 | Isi nama sekolah: `SDN UAT Test` | Field nama menerima input | 🟢 / 🔴 |
| 3 | Isi jumlah siswa: `150` | Field menerima angka | 🟢 / 🔴 |
| 4 | Pilih SPPG pengirim dari autocomplete | Bisa memilih SPPG dari daftar yang ada | 🟢 / 🔴 |
| 5 | Klik Simpan | Sekolah baru muncul di tabel | 🟢 / 🔴 |

**Catatan penguji**: _______________________________________________

---

## UAT-06 · Peta Interaktif Admin (Admin, Editor, Kepala)

> **Siapa yang menguji**: Admin, Editor, Kepala

### Skenario 06-A: Navigasi Peta Admin

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Di dashboard, klik menu "Peta Admin" | Halaman peta interaktif tampil penuh | 🟢 / 🔴 |
| 2 | Peta menampilkan semua titik SPPG | Ada marker/ikon di lokasi SPPG yang ada di database | 🟢 / 🔴 |
| 3 | Klik salah satu marker SPPG | Muncul panel detail SPPG (nama, alamat, kepala, dll.) | 🟢 / 🔴 |
| 4 | Panel detail menampilkan sekolah-sekolah di bawah SPPG itu | Daftar sekolah penerima manfaat tampil di panel | 🟢 / 🔴 |

### Skenario 06-B: Filter Layer Peta

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Cari tombol untuk toggle layer (Koperasi, Pasar, Buruan SAE) | Tombol toggle layer tersedia | 🟢 / 🔴 |
| 2 | Aktifkan layer "Koperasi" | Marker koperasi tampil di peta | 🟢 / 🔴 |
| 3 | Nonaktifkan layer "Koperasi" | Marker koperasi menghilang | 🟢 / 🔴 |
| 4 | Aktifkan semua layer sekaligus | Semua marker tampil tanpa error | 🟢 / 🔴 |

**Catatan penguji**: _______________________________________________

---

## UAT-07 · Import Data Excel (Admin Only)

> **Siapa yang menguji**: Admin
> **Prasyarat**: File `Data_Import_Dummy.xlsx` tersedia

### Skenario 07-A: Download Template Excel

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Di dashboard, cari tombol "Download Template" atau "Template Excel" | Tombol tersedia | 🟢 / 🔴 |
| 2 | Klik tombol download template | File `.xlsx` ter-download ke komputer | 🟢 / 🔴 |
| 3 | Buka file yang di-download di Excel/LibreOffice | File terbuka tanpa error, ada sheet dengan header kolom yang jelas | 🟢 / 🔴 |

### Skenario 07-B: Import File Excel

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Cari tombol "Import Excel" atau ikon upload | Tombol tersedia | 🟢 / 🔴 |
| 2 | Klik tombol, pilih file `Data_Import_Dummy.xlsx` | File dipilih, tidak ada error langsung | 🟢 / 🔴 |
| 3 | Muncul halaman/modal preview data | Terlihat tabel preview isi file sebelum diimport | 🟢 / 🔴 |
| 4 | Periksa data di preview — pastikan ada SPPG dan Sekolah | Data dari file Excel tampil dengan benar di preview | 🟢 / 🔴 |
| 5 | Klik "Konfirmasi Import" atau "Proses" | Progress import tampil (loading bar atau notifikasi) | 🟢 / 🔴 |
| 6 | Import selesai | Muncul ringkasan: berapa SPPG dan Sekolah yang ditambahkan/diperbarui | 🟢 / 🔴 |
| 7 | Cek tabel SPPG — data dari file sudah ada | Data dari file Excel sudah muncul di daftar | 🟢 / 🔴 |

**Data hasil import yang dicatat:**
- SPPG ditambahkan: ___
- SPPG diperbarui: ___
- Sekolah ditambahkan: ___
- Sekolah diperbarui: ___

### Skenario 07-C: Lihat Log Riwayat Import

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Cari tombol "Riwayat Import" atau "Log Impor" | Tombol tersedia | 🟢 / 🔴 |
| 2 | Klik tombol tersebut | Muncul tabel riwayat import | 🟢 / 🔴 |
| 3 | Cari import yang baru saja dilakukan | Ada entri dengan status "Berhasil" dan nama file yang benar | 🟢 / 🔴 |
| 4 | Arahkan cursor ke status "Berhasil" | Muncul tooltip dengan detail jika ada | 🟢 / 🔴 |

**Catatan penguji**: _______________________________________________

---

## UAT-08 · Export Data ke Excel (Semua Role)

### Skenario 08: Export Data

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Cari tombol "Export" atau "Unduh Excel" di dashboard | Tombol tersedia | 🟢 / 🔴 |
| 2 | Klik tombol Export | File `.xlsx` ter-download | 🟢 / 🔴 |
| 3 | Buka file Excel yang di-download | File terbuka, ada data SPPG dan Sekolah yang sesuai dengan yang ada di dashboard | 🟢 / 🔴 |
| 4 | Bandingkan total baris di Excel dengan angka "Total SPPG" di dashboard | Jumlah baris data ≈ angka di KPI card | 🟢 / 🔴 |

---

## UAT-09 · Backup & Restore Database (Admin & Super Admin)

> ⚠️ **PERHATIAN**: Skenario Restore hanya boleh diuji di environment **staging**, BUKAN production.

### Skenario 09-A: Buat Snapshot Backup (Admin)

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Di dashboard, cari menu "Backup & Restore" | Tombol atau menu tersedia | 🟢 / 🔴 |
| 2 | Klik "Buat Snapshot" | Muncul konfirmasi dialog | 🟢 / 🔴 |
| 3 | Klik "OK" / Konfirmasi | Loading sebentar, lalu muncul notifikasi berhasil dan nama file snapshot | 🟢 / 🔴 |
| 4 | Lihat daftar snapshot | Snapshot baru muncul di daftar dengan tanggal hari ini | 🟢 / 🔴 |

**Nama snapshot yang dibuat**: _______________________________________________

### Skenario 09-B: Restore Database (Super Admin — STAGING ONLY)

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Login sebagai Super Admin | Berhasil login | 🟢 / 🔴 |
| 2 | Buka Backup & Restore, pilih snapshot dari daftar | Tersedia tombol "Pilih untuk Restore" | 🟢 / 🔴 |
| 3 | Klik "Pilih untuk Restore" pada snapshot | Muncul panel konfirmasi restore | 🟢 / 🔴 |
| 4 | Ketik sembarangan di kolom konfirmasi, klik Jalankan | Tombol "Jalankan Restore" masih non-aktif (disabled) | 🟢 / 🔴 |
| 5 | Ketik persis: `KONFIRMASI RESTORE` | Tombol "Jalankan Restore" menjadi aktif | 🟢 / 🔴 |
| 6 | Klik "Jalankan Restore" | Proses restore berjalan, muncul notifikasi sukses | 🟢 / 🔴 |

**Catatan penguji**: _______________________________________________

---

## UAT-10 · Manajemen User (Super Admin Only)

> **Siapa yang menguji**: Super Admin saja

### Skenario 10-A: Melihat Daftar User

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Login sebagai `superadmin`, buka menu "Manajemen User" | Tabel daftar user tampil | 🟢 / 🔴 |
| 2 | Lihat kolom-kolom tabel | Ada kolom: Username, Email, Role, Status Aktif | 🟢 / 🔴 |

### Skenario 10-B: Buat User Baru

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Klik "+ Tambah User" | Form tambah user terbuka | 🟢 / 🔴 |
| 2 | Isi username: `uat_test_user` | Field menerima input | 🟢 / 🔴 |
| 3 | Isi email: `uat_test@test.local` | Field menerima input | 🟢 / 🔴 |
| 4 | Pilih Role: "Editor" | Dropdown role berfungsi | 🟢 / 🔴 |
| 5 | Klik Simpan | User baru muncul di tabel dengan status aktif | 🟢 / 🔴 |
| 6 | User baru mendapatkan password default | *(Admin memberitahu user tentang password default)* | 🟢 / 🔴 |

### Skenario 10-C: Nonaktifkan & Aktifkan User

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Temukan `uat_test_user`, klik toggle "Aktif/Nonaktif" | User berubah status menjadi Nonaktif | 🟢 / 🔴 |
| 2 | Coba login sebagai `uat_test_user` di tab lain | Login gagal, tidak bisa masuk | 🟢 / 🔴 |
| 3 | Kembali ke Manajemen User, aktifkan kembali user tersebut | User kembali aktif | 🟢 / 🔴 |
| 4 | Login ulang sebagai `uat_test_user` | Berhasil login | 🟢 / 🔴 |

### Skenario 10-D: Reset Password User

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Di Manajemen User, klik "Reset Password" untuk `uat_test_user` | Muncul konfirmasi atau form reset | 🟢 / 🔴 |
| 2 | Konfirmasi reset | Password user berhasil direset | 🟢 / 🔴 |
| 3 | Login dengan `uat_test_user` menggunakan password baru | Login berhasil (atau diminta ganti password first-login) | 🟢 / 🔴 |

**Catatan penguji**: _______________________________________________

---

## UAT-11 · Batasan Akses per Role (RBAC)

> **Tujuan**: Memastikan setiap role hanya bisa melihat dan melakukan apa yang seharusnya.

### Tabel Ekspektasi per Role

| Fitur | Super Admin | Admin | Editor | Kepala | Guest |
|---|---|---|---|---|---|
| Lihat Dashboard & Grafik | ✅ | ✅ | ✅ | ✅ | ✅ |
| Tambah SPPG/Sekolah | ✅ | ✅ | ✅ | ❌ | ❌ |
| Edit SPPG/Sekolah | ✅ | ✅ | ✅ | ❌ | ❌ |
| Hapus SPPG/Sekolah | ✅ | ✅ | ❌ | ❌ | ❌ |
| Import Excel | ✅ | ✅ | ❌ | ❌ | ❌ |
| Export Excel | ✅ | ✅ | ✅ | ✅ | ✅ |
| Manajemen User | ✅ | ❌ | ❌ | ❌ | ❌ |
| Kelola API Keys | ✅ | ✅ | ❌ | ❌ | ❌ |
| Backup Database | ✅ | ✅ | ❌ | ❌ | ❌ |
| Restore Database | ✅ | ❌ | ❌ | ❌ | ❌ |

### Skenario 11-A: Editor Tidak Bisa Hapus

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Login sebagai `editor` | Berhasil login | 🟢 / 🔴 |
| 2 | Buka tabel SPPG | Tabel tampil, tombol Edit ada, tombol Hapus **tidak ada / disabled** | 🟢 / 🔴 |
| 3 | Cek menu Import | Menu Import tidak tersedia atau ditampilkan sebagai read-only | 🟢 / 🔴 |

### Skenario 11-B: Guest Tidak Bisa Edit

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Login sebagai `guest` | Berhasil login | 🟢 / 🔴 |
| 2 | Buka tabel SPPG | Tombol Edit dan Hapus **tidak ada** | 🟢 / 🔴 |
| 3 | Buka halaman Manajemen User | Halaman tidak dapat diakses atau diarahkan ke dashboard | 🟢 / 🔴 |

### Skenario 11-C: Kepala SPPG Hanya Lihat SPPG Miliknya

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Login sebagai akun dengan role "Kepala" yang sudah dikonfigurasi | Berhasil login | 🟢 / 🔴 |
| 2 | Buka tabel SPPG | Hanya SPPG miliknya yang tampil (bukan semua SPPG) | 🟢 / 🔴 |
| 3 | Buka tabel Sekolah | Hanya sekolah di bawah SPPG-nya yang tampil | 🟢 / 🔴 |

**Catatan penguji**: _______________________________________________

---

## UAT-12 · Halaman Analisis (Admin & Editor)

### Skenario 12: Fitur Analisis Data

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Login sebagai admin, buka menu "Analisis" | Halaman Analisis tampil | 🟢 / 🔴 |
| 2 | Lihat konten halaman | Ada grafik atau tabel analitik | 🟢 / 🔴 |
| 3 | Interaksi dengan filter jika ada | Filter berfungsi, data berubah sesuai pilihan | 🟢 / 🔴 |

---

## UAT-13 · Notifikasi & Feedback (Semua Role)

> **Tujuan**: Memastikan pengguna selalu mendapat umpan balik dari setiap tindakan.

| # | Aksi | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Simpan data baru berhasil | Muncul notifikasi "Berhasil disimpan" (toast notification) | 🟢 / 🔴 |
| 2 | Hapus data berhasil | Muncul notifikasi "Berhasil dihapus" | 🟢 / 🔴 |
| 3 | Import berhasil | Muncul ringkasan hasil import | 🟢 / 🔴 |
| 4 | Gagal menyimpan karena validasi | Muncul pesan error yang jelas dan spesifik | 🟢 / 🔴 |
| 5 | Koneksi internet terputus saat submit | Muncul pesan error yang informatif, bukan halaman putih/crash | 🟢 / 🔴 |

---

## UAT-14 · Responsivitas Tampilan (Opsional)

| # | Langkah | Yang Diharapkan | Hasil |
|---|---|---|---|
| 1 | Buka beranda di layar laptop (1366x768) | Semua konten tampil proporsional | 🟢 / 🔴 |
| 2 | Buka dashboard admin di layar laptop | Sidebar dan tabel tidak terpotong | 🟢 / 🔴 |
| 3 | Buka beranda di smartphone (mode portrait) | Konten menyesuaikan lebar layar | 🟢 / 🔴 |
| 4 | Navigasi halaman di mobile | Tombol dan menu dapat ditekan dengan jari | 🟢 / 🔴 |

---

## Lembar Rekapitulasi UAT

**Tanggal Pengujian**: _________________________
**Penguji**: _________________________
**Environment** (staging/production): _________________________

| No | Skenario | Total TC | LULUS | GAGAL | Catatan |
|---|---|---|---|---|---|
| UAT-01 | Beranda Publik | 10 | | | |
| UAT-02 | Login & Sesi | 12 | | | |
| UAT-03 | Dashboard & Grafik | 10 | | | |
| UAT-04 | Manajemen SPPG | 15 | | | |
| UAT-05 | Manajemen Sekolah | 7 | | | |
| UAT-06 | Peta Admin | 8 | | | |
| UAT-07 | Import Excel | 11 | | | |
| UAT-08 | Export Excel | 4 | | | |
| UAT-09 | Backup & Restore | 10 | | | |
| UAT-10 | Manajemen User | 13 | | | |
| UAT-11 | Batasan Role (RBAC) | 9 | | | |
| UAT-12 | Halaman Analisis | 3 | | | |
| UAT-13 | Notifikasi & Feedback | 5 | | | |
| UAT-14 | Responsivitas | 4 | | | |
| **TOTAL** | | **121** | | | |

---

## Kriteria Penerimaan UAT

| Keputusan | Kondisi |
|---|---|
| ✅ **DITERIMA** | ≥ 95% skenario LULUS, tidak ada skenario kritis yang gagal |
| ⚠️ **DITERIMA BERSYARAT** | 85–94% LULUS, skenario yang gagal bukan UAT-02 / UAT-11 / UAT-04 |
| ❌ **DITOLAK / PERLU PERBAIKAN** | < 85% LULUS, atau ada kegagalan pada UAT-02 (Login), UAT-04 (CRUD), atau UAT-11 (RBAC) |

> **Skenario Kritis** (wajib 100% LULUS): UAT-02, UAT-04, UAT-07, UAT-11

---

## Catatan & Temuan Umum

```
Temuan 1: _______________________________________________
Temuan 2: _______________________________________________
Temuan 3: _______________________________________________
```

**Tanda tangan penguji**: _________________________
**Tanda tangan PIC Teknis**: _________________________
