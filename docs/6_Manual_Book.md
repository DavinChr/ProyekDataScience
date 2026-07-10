# 6. Manual Book (User Guide)

Dokumen ini merupakan panduan ringkas bagi pengguna administratif (Admin MONEV) untuk mengoperasikan fungsi-fungsi utama dari **MBG Bandung Dashboard**.

## 6.1 Memulai Sesi (Login)
Untuk mengakses halaman manajemen dan pemetaan yang bersifat internal, pengguna harus melalui tahap otentikasi.
1. Buka URL utama dashboard (Contoh: `https://mbg-bandung.pages.dev`).
2. Masukkan `Username` dan `Password` yang telah diberikan oleh Administrator.
3. Klik tombol **Masuk**. Jika berhasil, Anda akan dialihkan ke layar beranda (Dashboard). Sesi akan tersimpan selama Anda tidak memencet tombol *Logout*.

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
   * Klik **Mulai Impor**. Tunggu notifikasi konfirmasi "Berhasil di-import".
