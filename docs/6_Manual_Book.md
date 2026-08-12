# 6. Manual Book (User Guide)

Dokumen ini merupakan panduan ringkas bagi pengguna administratif (Admin MONEV) untuk mengoperasikan fungsi-fungsi utama dari **MBG Bandung Dashboard**.

## 6.1 Memulai Sesi (Login)
Untuk mengakses halaman manajemen dan pemetaan yang bersifat internal, pengguna harus melalui tahap otentikasi.
1. Buka URL utama dashboard (Contoh: `https://mbg-bandung.pages.dev`).
2. Masukkan `Username` dan `Password` yang telah diberikan oleh Administrator.
3. Klik tombol **Masuk**. Jika berhasil, Anda akan dialihkan ke layar beranda (Dashboard). Sesi akan tersimpan selama Anda tidak memencet tombol *Logout*.
4. **Catatan Keamanan (First-Login):** Jika Anda menggunakan akun baru yang dibuat oleh sistem, Anda akan **dipaksa untuk mengganti password** pada saat login pertama kali. Anda tidak akan bisa mengakses menu apapun sebelum password diubah.

> **Informasi Akun Demo (Dummy Accounts)**
> Untuk keperluan demonstrasi atau pengujian, sistem menyediakan akun dengan password `changepass123`. Akun-akun ini memiliki pengecualian (bisa langsung login tanpa ganti password):
> - `superadmin` (Super Admin) - Akses penuh
> - `admin` (Admin) - Akses penuh
> - `editor` (Editor) - Bisa ubah/tambah data, tapi tidak bisa import Excel
> - `kepala` (Kepala SPPG) - Hanya bisa membaca & mengedit data spesifik
> - `guest` (Guest) - Hanya bisa membaca (Read-Only)

## 6.2 Navigasi Dashboard & Pemetaan Spasial
Halaman awal setelah login akan menyajikan ringkasan metrik statistik operasional dan peta geospasial 3D.
1. **Peta Interaktif:** Gunakan *mouse* (Klik Kiri tahan untuk menggeser peta, Klik Kanan tahan untuk memiringkan/rotasi peta 3D).
2. **Legend dan Kontrol Layar:** Di sebelah sudut peta, terdapat opsi (*toggle*) untuk mengaktifkan atau menonaktifkan layer tertentu (misal: hanya melihat SPPG saja, atau menampilkan garis rute dari SPPG ke Sasaran).
3. **Klik Titik Lokasi:** Klik pada salah satu marker/titik di peta untuk memunculkan detail data logistik lokasi tersebut (*Tooltip Information*).

## 6.3 Manajemen Data Master (SPPG dan Sasaran)
Fitur inti dari aplikasi untuk melengkapi atau merevisi profil logistik:
1. **Melihat Data:** Navigasikan kursor ke Menu di *Sidebar* dan klik opsi **Data SPPG** atau **Data Sasaran**. Sistem akan menampilkan tabel berisikan seluruh daftar.
2. **Menambah Data (Add):**
   * Klik tombol **Tambah Data Baru** di kanan atas tabel.
   * Isi *form* yang diwajibkan (Nama, Kelurahan, Alamat, Koordinat Latitude, Koordinat Longitude).
   * Khusus untuk `SPPG`, Anda bisa menetapkan waktu operasional (masak & distribusi).
   * Klik **Simpan**.
3. **Mengubah Data (Edit):**
   * Cari data pada tabel, lalu klik tombol bergambar *Pensil/Edit*.
   * Lakukan koreksi (sistem secara otomatis mencatat *audit log* atas perubahan penting ini).
   * Klik **Perbarui**.

## 6.4 Fungsionalitas Ekspor dan Impor Massal
Berguna untuk memperbarui ratusan data secara bersamaan via aplikasi Spreadsheet (Excel).
1. **Export Data:** Di halaman tabel SPPG / Sasaran, klik tombol **Unduh Rekap (Excel)**. File `.xlsx` akan langsung tersimpan di komputer Anda.
2. **Import Data:**
   * Di halaman menu SPPG / Sasaran, tekan tombol **Upload Data CSV/Excel**.
   * Pilih file `.xlsx` dari komputer Anda (Pastikan Anda menggunakan *template* kolom yang baku, biasanya mengacu pada file yang baru Anda Ekspor).
   * **Catatan Pintar (Merged Cells):** Sistem sudah dilengkapi parser cerdas yang bisa membaca format sel tergabung (*Merged Cells*). Walaupun data Induk (SPPG) di-merge secara vertikal untuk membawahi banyak data Anak (Sekolah), sistem akan otomatis membaca dan mendistribusikan nilainya dengan akurat!
   * Klik **Mulai Impor**. Tunggu notifikasi konfirmasi "Berhasil di-import".

## 6.5 Manajemen Pengguna (Khusus Super Admin)
Fitur ini digunakan secara khusus oleh **Super Admin** untuk mengelola hak akses seluruh pengguna di dalam sistem.
1. **Mengakses Halaman:** Klik menu **Manajemen User** di sidebar navigasi kiri.
2. **Menambah Pengguna Baru:**
   * Klik tombol **Tambah Pengguna Baru**.
   * Pilih **Role** (Peran) yang ingin diberikan (misal: Admin, Editor, Kepala SPPG).
   * Sistem akan otomatis *meng-generate* **Username** dan mengatur password awal ke bawaan (`changepass123`). Pengguna tersebut nantinya akan dipaksa mengganti sandi ini saat pertama kali *login*.
3. **Mengganti Role / Status Akun:**
   * Anda bisa menonaktifkan akun sementara (suspend) dengan mengeklik tombol switch/toggle aktif di baris pengguna tersebut.
   * *(Sistem otomatis merekam aktivitas log pengubahan status di latar belakang).*
4. **Reset Password:**
   * Jika ada pengguna yang lupa sandi, klik tombol **Gembok / Kunci** kuning di baris nama pengguna tersebut.
   * Kata sandi akun tersebut akan dikembalikan ke setelan default sistem.
