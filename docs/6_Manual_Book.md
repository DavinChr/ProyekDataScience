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
   * Sistem akan otomatis *meng-generate* **Username** dan mengatur password awal ke bawaan (`changepass123`). Pengguna tersebut nantinya akan **dipaksa mengganti sandi** ini saat pertama kali *login* (lihat Seksi 6.10).
3. **Mengganti Role / Status Akun:**
   * Anda bisa menonaktifkan akun sementara (suspend) dengan mengeklik tombol switch/toggle aktif di baris pengguna tersebut.
   * *(Sistem otomatis merekam aktivitas log pengubahan status di latar belakang).*
4. **Reset Password:**
   * Jika ada pengguna yang lupa sandi, klik tombol **Gembok / Kunci** kuning di baris nama pengguna tersebut.
   * Kata sandi akun tersebut akan dikembalikan ke setelan default sistem.

---

## 6.6 Menangani Kesalahan Impor & Pemecahan Masalah (Troubleshooting)

Proses impor massal via Excel dirancang untuk mempercepat penginputan data. Namun, kesalahan format file atau penataan kolom dapat terjadi. Berikut adalah panduan penanganan untuk setiap skenario kesalahan:

### Skenario 1: Impor Gagal Total (Timbul Pesan Error / Upload Ditolak)
* **Gejala:** Sistem menampilkan notifikasi merah *"Import Gagal"* dan data tidak bertambah sama sekali.
* **Penyebab Utama:**
  1. Format file bukan `.xlsx` atau file mengalami kerusakan (*corrupt*).
  2. Struktur *header* (nama kolom di baris pertama) diubah, dihapus, atau tidak sesuai dengan *template* baku.
  3. Terdapat kesalahan tipe data fatal (misal: kolom koordinat diisi teks, atau kolom wajib/mandatory dikosongkan).
* **Mekanisme Keamanan Sistem (Atomic Rollback):**
  > [!NOTE]
  > Sistem menggunakan transaksi basis data *Atomic*. Jika terjadi 1 baris kesalahan tipe data, sistem akan secara otomatis **membatalkan (ROLLBACK) seluruh transaksi**. Tidak ada data setengah masuk atau data sampah yang tersimpan.
* **Langkah Penanganan Admin:**
  1. Unduh kembali **Template Baku Excel** resmi dari menu Impor Data di Dashboard.
  2. Pastikan susunan dan nama kolom baris ke-1 **tidak diubah/dihapus**.
  3. Cek kembali data yang diisikan: pastikan koordinat Latitude/Longitude berupa angka desimal dengan tanda titik (`.`) bukan koma (`,`).
  4. Simpan file lalu lakukan *upload* ulang.

---

### Skenario 2: Impor Berhasil, Namun Data Tertukar / Kolom Bergeser
* **Gejala:** Notifikasi menunjukkan *"Import Berhasil"*, namun saat dicek di tabel, isi kolom tertukar (misal: Alamat masuk ke kolom Nama SPPG, atau Latitude/Longitude terbalik).
* **Penyebab Utama:** Struktur kolom pada file Excel yang di-upload bergeser/teracak, tetapi tipe datanya masih dianggap valid oleh database sehingga lolos dari validasi awal.
* **Strategi Penanganan:**
  > [!IMPORTANT]
  > **Jangan melakukan koreksi manual satu per satu** pada ribuan baris data yang tertukar karena sangat tidak efisien dan berisiko tinggi.
* **Langkah Pembersihan & Impor Ulang:**
  1. **Identifikasi Batch Data Terdampak:** Gunakan fitur *Riwayat Aktivitas* (`GET /api/audit/logs`) atau *Import Logs* (`GET /api/import/logs`) untuk menemukan batch impor bermasalah.
  2. **Pembersihan Data (Pilih salah satu metode):**
     * **Metode A (Overwriting via Upsert):** Perbaiki susunan kolom pada file Excel asal, lalu lakukan **impor ulang**. Sistem akan menimpa (*overwrite*) data lama yang salah.
     * **Metode B (Hapus Massal):** Gunakan fitur **Bulk Delete** (`DELETE /api/sppg/bulk` atau `/api/sasaran/bulk`) — lihat **Seksi 6.8**.
     * **Metode C (Point-in-Time Restore):** Gunakan fitur **Backup & Restore** — lihat **Seksi 6.9**.
  3. **Perbaiki File Source:** Rapikan tata letak kolom hingga sesuai *template* resmi.
  4. **Impor Ulang:** Lakukan *upload* ulang dengan file yang sudah rapi.

---

### Skenario 3: Kendala Format Sel Khusus (Merged Cells & Tanda Baca)
* **Gejala:** Nilai data induk (SPPG) tidak terbawa ke data anak (Sasaran/Sekolah), atau lokasi marker peta berada di tengah laut / tidak muncul.
* **Langkah Penanganan:**
  1. **Merged Cells (Sel Tergabung):** Pastikan penggabungan sel vertikal dilakukan dengan rapi pada kolom Induk (SPPG) melingkupi baris-baris Anak (Sasaran).
  2. **Format Desimal Koordinat:** Pastikan format koordinat menggunakan tanda titik (`.`), contoh: `-6.917464` dan `107.619123`. Jangan gunakan tanda koma (`,`) karena dapat terbaca sebagai karakter teks atau ribuan.

---

## 6.7 Riwayat Aktivitas / Audit Log (Admin & Super Admin)

Fitur ini memungkinkan Admin dan Super Admin untuk memantau seluruh aksi yang pernah dilakukan di dalam sistem secara transparan. Setiap operasi **tambah, ubah, dan hapus** data dicatat otomatis di latar belakang oleh sistem.

### Informasi yang Dicatat per Entri Log:
| Kolom | Keterangan |
|---|---|
| `created_at` | Tanggal dan waktu aksi |
| `username` | Nama pengguna yang melakukan aksi |
| `action` | Jenis aksi: `CREATE` / `UPDATE` / `DELETE` / `BULK_DELETE` / `IMPORT` / `RESTORE` |
| `entity_type` | Tipe data yang diubah (`sppg`, `sasaran`, `koperasi`, `pasar`, `buruan_sae`) |
| `entity_name` | Nama data yang terdampak (snapshot) |
| `old_values` | Nilai data **sebelum** diubah (untuk UPDATE/DELETE) |
| `new_values` | Nilai data **setelah** diubah (untuk CREATE/UPDATE) |
| `ip_address` | Alamat IP pengguna |

### Cara Mengakses Audit Log (API):
* **Semua log:** `GET /api/audit/logs`
* **Filter:** `?entity_type=sppg&action=DELETE&from=2025-01-01&to=2025-12-31&limit=100`
* **Riwayat 1 entitas:** `GET /api/audit/logs/entity/{id}?entity=sppg`
* **Statistik ringkas:** `GET /api/audit/stats`

> [!NOTE]
> Audit Log bersifat *read-only*. Admin tidak dapat menghapus atau mengubah entri log yang sudah tercatat, sehingga tidak dapat ditutupi jejaknya.

---

## 6.8 Hapus Massal / Bulk Delete (Admin & Super Admin)

Fitur ini memungkinkan penghapusan banyak data sekaligus dalam satu perintah. Berguna untuk membersihkan data hasil impor yang bermasalah secara cepat.

> [!IMPORTANT]
> Bulk Delete adalah operasi **soft-delete**. Data tidak dihapus permanen dari database, melainkan ditandai tersembunyi (`datedeleted`). Data masih dapat dipulihkan oleh Super Admin melalui fitur Point-in-Time Restore (Seksi 6.9).

### Endpoint:
| Entitas | Endpoint | Maks. ID per request |
|---|---|---|
| SPPG | `DELETE /api/sppg/bulk` | 500 ID |
| Sasaran | `DELETE /api/sasaran/bulk` | 500 ID |

### Format Request Body:
```json
{
  "ids": [101, 102, 103, 150, 200]
}
```

### Cara Kerja:
1. Kirim request dengan daftar ID yang ingin dihapus.
2. Sistem soft-delete semua ID dalam 1 transaksi database (atomic).
3. Setelah selesai, 1 entri `BULK_DELETE` dicatat di Audit Log (mencantumkan daftar ID).
4. Response berisi jumlah baris yang berhasil dihapus: `{ "success": true, "deleted": 5 }`.

---

## 6.9 Backup & Point-in-Time Restore / PITR (Admin / Super Admin)

Fitur ini memungkinkan administrator membuat cadangan (*snapshot*) seluruh data aktif dan memulihkan database ke kondisi tersebut jika terjadi kesalahan masif.

### Membuat Snapshot Backup:
* **Endpoint:** `POST /api/backup/create` *(Admin & Super Admin)*
* Sistem mengekspor seluruh data aktif (SPPG, Sasaran, Koperasi, Pasar, Buruan SAE) ke file JSON tersimpan di server.
* Response berisi `snapshotId` yang digunakan untuk restore nanti.
* Snapshot juga **dibuat otomatis sebelum setiap proses restore** sebagai jaring pengaman darurat.

### Melihat Daftar Snapshot:
* **Endpoint:** `GET /api/backup/list` *(Admin & Super Admin)*
* Menampilkan semua snapshot yang tersedia beserta tanggal, ukuran file, dan pembuat snapshot.

### Melakukan Restore:
> [!CAUTION]
> **Operasi DESTRUKTIF dan tidak dapat dibatalkan.** Restore akan menghapus semua data aktif yang ada dan menggantinya dengan data dari snapshot. **Buat snapshot baru terlebih dahulu** sebelum melanjutkan.

* **Endpoint:** `POST /api/backup/restore` *(Khusus Super Admin)*
* **Konfirmasi wajib:** Request body harus menyertakan field `confirmation` dengan nilai **persis**:
  ```
  KONFIRMASI RESTORE
  ```
* **Format Request:**
  ```json
  {
    "snapshotId": "backup_2025-01-15T10-30-00.json",
    "confirmation": "KONFIRMASI RESTORE"
  }
  ```
* Sistem secara otomatis membuat **backup darurat** sebelum restore dimulai — sehingga kondisi *sebelum restore* pun tetap bisa dipulihkan.

---

## 6.10 Login Pertama & Wajib Ganti Password (Force Password Change)

Semua akun pengguna yang **baru dibuat** oleh Super Admin via menu Manajemen User akan otomatis masuk ke mode "Login Pertama" (`is_first_login = TRUE`).

### Alur Login Pertama:
1. Super Admin membuat akun baru → password default ditetapkan, flag pertama kali login diaktifkan.
2. Pengguna baru mencoba login → sistem menampilkan **layar ganti password wajib** (tidak bisa dilewati).
3. Seluruh menu dashboard **terkunci** hingga password berhasil diubah.
4. Setelah mengganti password → flag dinonaktifkan, pengguna dapat login normal seperti biasa.

> [!NOTE]
> Akun demo (`admin`, `superadmin`, `editor`, `kepala`, `guest`) dikecualikan dari aturan ini — mereka dapat langsung login tanpa perlu ganti password.

---

## 6.11 Memahami Skor & Analisis Distribusi

Halaman **Analisis** pada Dashboard menyajikan 3 jenis analisis statistik berbasis data *live* dari database. Berikut cara membaca masing-masing analisis:

### Tab 1 — Blank Spot (Rasio Sekolah per SPPG)
* **Formula:** `Jumlah Sekolah ÷ Jumlah SPPG` per Kecamatan
* **Cara Membaca:**
  * Rasio makin tinggi → 1 SPPG menanggung makin banyak sekolah (potensi overload)
  * **Rasio > 5×** = Berisiko Tinggi *(warna kuning)*
  * **Jumlah SPPG = 0** = Blank Spot kritis — kecamatan tidak memiliki SPPG *(warna merah)*
  * **Rasio ≤ 5×** = Normal *(warna hijau)*
* **Rekomendasi Tindakan:** Kecamatan berstatus *blank* atau *berisiko tinggi* perlu penambahan SPPG atau redistribusi sasaran ke kecamatan tetangga.

### Tab 2 — Overload SPPG (Beban Porsi)
* **Formula:** Beban (total porsi) SPPG dibandingkan terhadap `mean + 1.5 × standar deviasi (σ)` seluruh SPPG
* **Cara Membaca:**
  * **Di atas threshold (mean + 1.5σ)** = 🚨 Kritis *(merah)* — SPPG berisiko tidak mampu menyelesaikan distribusi tepat waktu
  * **Antara mean dan threshold** = ⚠ Waspada *(kuning)*
  * **Di bawah mean** = ✓ Normal *(biru)*
* **Rekomendasi Tindakan:** SPPG berstatus *Kritis* perlu redistribusi sekolah ke SPPG lain yang lebih ringan bebannya, atau pembukaan SPPG baru di kecamatan tersebut.

### Tab 3 — Rute Kritis (Jarak Pengantaran)
* **Formula:** Jarak Haversine SPPG→Sekolah dibandingkan terhadap `mean + 1.5σ` semua rute
* **Cara Membaca:**
  * **Jarak di atas threshold** = Rute outlier / tidak wajar *(merah)* — kemungkinan sekolah dapat dilayani oleh SPPG lain yang lebih dekat
  * **Jarak antara mean dan threshold** = Waspada *(kuning)*
  * **Jarak di bawah mean** = Normal *(biru)*
* **Rekomendasi Tindakan:** Pasangan SPPG→Sekolah berstatus *Kritis* perlu dikaji ulang — pertimbangkan memindahkan sekolah tersebut ke SPPG terdekat secara geografis.

---

### 6.11.4 Metrik Evaluasi Tambahan (IQR Toleransi & Gradien Kontinu)
Selain formula standar deviasi yang tampil di dashboard *live*, tim Data Science menyediakan dua metrik komparasi lanjutan untuk evaluasi kebijakan redistribusi:
1. **Metrik IQR Toleransi ($Q_3 + 0{,}5 \times IQR$):** Menggunakan batas interkuartil non-parametrik yang tahan outlier ekstrim dan menyediakan zona transisi "Waspada" sebelum memvonis suatu dapur "Kritis".
2. **Metrik Skor Gradien Kontinu ($0{,}0 \to 1{,}0$):** Menghilangkan efek pemotongan kaku (*cliff effect*), memungkinkan pemeringkatan tingkat urgensi intervensi secara linier dan pembobotan radius suplai bahan baku Buruan Sae (3–5 km).

> [!NOTE]
> Penjabaran matematis mendalam, grafik kurva distribusi, boxplot komparatif, dan data rekapitulasi perkecamatan dapat dilihat pada [9. Laporan Analisis Data Science & Geospasial](file:///d:/KULIAH/Sem7/ProDS/ProyekDataScience/docs/9_Data_Science_and_Analytics_Report.md#93-analisis-statistik-penentuan-beban-layanan--deteksi-outlier-spasial).

