# DOKUMEN HASIL PENGUJIAN PENGGUNA AKHIR
## (USER ACCEPTANCE TESTING - UAT)
### Sistem Informasi Dashboard Pemantauan Program Makan Bergizi Gratis (MBG) Kota Bandung

---

### Informasi Dokumen & Pengujian

- **Nama Sistem**: Dashboard Pemantauan & Analisis Spasial MBG Kota Bandung
- **Metode Pengujian**: *Role-Based User Acceptance Testing* (UAT) / Pengujian Berbasis Skenario Peran
- **Metode Pendekatan**: *Black-Box Testing* (Verifikasi fungsionalitas dari sudut pandang pengguna akhir)
- **Lingkungan Pengujian**: Server Staging / Production (`https://mbg.bandung.go.id`)
- **Peran Penguji yang Terlibat**:
  1. **Publik / Tamu**: Masyarakat umum, wali murid, stakeholder eksternal.
  2. **Editor**: Operator penginput data dan peninjau analitik.
  3. **Admin**: Pengelola data operasional SPPG, sekolah, pasokan, serta integrasi data.
  4. **Super Admin**: Administrator sistem tertinggi (manajemen user, backup/restore, audit keamanan).
  5. **Pengembang / Integrator Eksternal**: Pengguna layanan API Integration Disdik/Pemkot.

---

### Kriteria Status Pengujian

| Status | Definisi |
| :--- | :--- |
| 🟢 **Lulus (Pass)** | Fungsionalitas berjalan normal dan hasil pengujian sesuai dengan hasil yang diharapkan. |
| 🔴 **Gagal (Fail)** | Terjadi galat (*error*), fungsi tidak berjalan, atau hasil menyimpang dari spesifikasi. |
| ⚪ **Belum Diuji** | Skenario telah dirancang namun belum dieksekusi oleh penguji. |

---

## Tabel 6.1 Tabel Hasil Pengujian Pengguna Akhir (Role-Based Acceptance)

| No | Modul Sistem | Peran Penguji | Skenario & Langkah Pengujian UAT | Hasil yang Diharapkan (*Expected Result*) | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **1** | **Beranda Publik (Public Portal)** | Publik / Tamu / Semua Pengguna | **1.1 Akses Beranda Utama:**<br>Membuka URL beranda MBG Bandung di peramban web (*browser*). | Halaman beranda terbuka penuh, tata letak rapi, responsif, dan tidak ada pesan galat/konsol *error*. | Belum Diuji |
| | | | **1.2 Hero Banner:**<br>Melihat bagian atas beranda (*Hero Banner*). | Judul program MBG Kota Bandung, deskripsi singkat, dan grafis spanduk (*banner*) tampil proporsional. | Belum Diuji |
| | | | **1.3 Ringkasan Statistik Utama:**<br>*Scroll* halaman ke area ringkasan statistik. | Kartu KPI Utama (Total SPPG Aktif, Total Sekolah Terlayani, dan Estimasi Porsi/Hari) tampil akurat. | Belum Diuji |
| | | | **1.4 Tampilan Peta Interaktif:**<br>Melihat bagian modul peta sebaran geospasial. | Peta interaktif termuat dengan benar beserta titik penanda (*marker*) lokasi SPPG di wilayah Bandung. | Belum Diuji |
| | | | **1.5 Interaksi Titik Penanda (Marker):**<br>Melakukan klik pada salah satu *marker* SPPG di peta. | Muncul jendela *popup* informasi detail singkat (Nama SPPG, Kapasitas, Alamat/Kecamatan). | Belum Diuji |
| | | | **1.6 Informasi Kaki Halaman (Footer):**<br>*Scroll* ke bagian paling bawah beranda. | Informasi instansi terkait (Dinas/Pemkot), tautan regulasi, kontak, dan hak cipta tersedia lengkap. | Belum Diuji |
| | | | **1.7 Filter & Lapisan Peta:**<br>Mencari dan menekan tombol filter/lapisan (*layer*) peta. | Panel filter dan kontrol *layer* peta terbuka serta dapat diaktifkan/dinonaktifkan dengan lancar. | Belum Diuji |
| | | | **1.8 Navigasi Detail SPPG:**<br>Klik *marker* SPPG melalui navigasi/daftar peta. | Panel informasi samping SPPG terbuka menampilkan data rincian operasional unit. | Belum Diuji |
| | | | **1.9 Navigasi Pembesaran (Zoom In):**<br>Melakukan aksi *zoom in* pada peta. | Tampilan peta membesar secara halus (*smooth*), resolusi detail jalan jelas, dan posisi *marker* presisi. | Belum Diuji |
| | | | **1.10 Navigasi Pengecilan (Zoom Out):**<br>Melakukan aksi *zoom out* pada peta. | Tampilan peta mengecil hingga menjangkau seluruh batas wilayah administratif Kota Bandung. | Belum Diuji |
| **2** | **Login & Pengelolaan Sesi** | Seluruh Akun Terdaftar (Admin, Editor, Super Admin) | **2.1 Skenario Login Normal:**<br>1. Buka halaman `/dapur-admin`.<br>2. Masukkan *username* dan *password* yang valid.<br>3. Klik tombol Masuk.<br>4. Periksa informasi akun pada pojok atas *dashboard*.<br>5. Lakukan penyegaran (*refresh*) halaman *dashboard*. | 1. Form autentikasi tampil bersih.<br>2. Pengguna berhasil dialihkan (*redirect*) ke layar *dashboard*.<br>3. Identitas nama pengguna dan peran (*role*) terlihat jelas.<br>4. Sesi autentikasi tetap terjaga (tidak ter-*logout* sendiri). | Belum Diuji |
| | | | **2.2 Skenario Login Kredensial Salah & Validasi:**<br>1. Masukkan *username* terdaftar dengan *password* keliru.<br>2. Masukkan *username* acak yang tidak terdaftar di sistem.<br>3. Kosongkan kolom isian lalu klik Masuk. | 1. Sistem menolak dan menampilkan pesan peringatan kata sandi tidak cocok.<br>2. Sistem menampilkan pesan informatif bahwa akun tidak ditemukan.<br>3. Validasi peramban/form muncul menandakan kolom wajib diisi (*required*). | Belum Diuji |
| | | | **2.3 First Time Login (Kewajiban Ganti Password):**<br>1. Login menggunakan kredensial akun baru dari admin.<br>2. Masukkan kata sandi baru sesuai kebijakan keamanan.<br>3. Simpan kata sandi baru.<br>4. Uji login kembali menggunakan kata sandi lama.<br>5. Uji login kembali menggunakan kata sandi baru. | 1. Sistem otomatis mendeteksi akun perdana dan mewajibkan ganti *password* sebelum masuk *dashboard*.<br>2. Form menerima kata sandi baru yang valid.<br>3. Kata sandi terbarui di sistem.<br>4. Percobaan login dengan *password* lama ditolak.<br>5. Percobaan dengan *password* baru berhasil masuk. | Belum Diuji |
| **3** | **Dashboard Utama & Grafik Analitik** | Admin, Editor, Super Admin | **3.1 Tinjauan Indikator Kinerja Utama (KPI Cards):**<br>1. Buka halaman *Dashboard*.<br>2. Periksa metrik Total SPPG, Total Porsi/Hari, Sekolah, dan Titik Pasok.<br>3. Periksa format penulisan angka statistik. | Empat kartu KPI utama tampil lengkap; angka tidak bernilai kosong atau *null*; seluruh angka kuantitas tersaji dalam format pemisah ribuan standar Indonesia (contoh: 15.000). | Belum Diuji |
| | | | **3.2 Grafik Top 15 SPPG Berdasarkan Kapasitas:**<br>1. Perhatikan bagan batang horizontal Top 15 SPPG.<br>2. Arahkan kursor (*hover*) ke salah satu batang grafik. | Grafik batang horizontal tersusun rapi dari kapasitas terbesar; *tooltip* interaktif muncul menampilkan nama SPPG dan angka porsi secara tepat. | Belum Diuji |
| | | | **3.3 Visualisasi Scatter Plot & Distribusi:**<br>1. Memeriksa visualisasi Efisiensi vs Jarak Optimal.<br>2. Memeriksa grafik Beban Siswa per Kecamatan.<br>3. Memeriksa grafik Proporsi Porsi per Jenjang Pendidikan. | 1. *Scatter plot* memetakan korelasi jarak vs kuota porsi.<br>2. Grafik batang vertikal kecamatan terurut jelas.<br>3. Diagram lingkaran (*pie/donut chart*) menampilkan persentase distribusi jenjang (SD, SMP, SMA) proporsional. | Belum Diuji |
| | | | **3.4 Validasi Integritas Data Analitik Tambahan:**<br>Memeriksa angka analitik: Rata-rata Jarak, Batas Ambang (*Threshold*) Pencilan, Indeks Macet, dan Relasi Aktif. | Seluruh metrik analitik kalkulatif menampilkan angka valid dan logis, tidak ditemukan nilai `undefined`, `NaN`, atau kotak kosong. | Belum Diuji |
| **4** | **Manajemen Database (CRUD)** | Admin & Super Admin | **4.1 Tinjauan & Pencarian Data Master:**<br>1. Masuk ke modul Menu Database.<br>2. Buka tab data: Sekolah, SPPG, Buruan Sae, Pasar, Koperasi.<br>3. Masukkan kata kunci pencarian pada kolom pencarian data. | Seluruh baris data tabel master tampil terstruktur lengkap dengan penomoran/paginasi; fungsi *search* secara instan menyaring data sesuai kata kunci yang dicari. | Belum Diuji |
| | | | **4.2 Penambahan Entitas Baru (Create):**<br>1. Pilih salah satu tab data (misal: SPPG / Sekolah).<br>2. Klik tombol "+ Tambah Data".<br>3. Isi formulir parameter data secara lengkap.<br>4. Klik tombol "Simpan / Tambahkan Data".<br>5. Verifikasi pada tabel utama. | Sistem menyimpan entitas baru ke basis data; modal form tertutup; data baru langsung muncul di baris tabel dengan notifikasi sukses. | Belum Diuji |
| | | | **4.3 Pembaruan / Sunting Data (Update):**<br>1. Pilih salah satu data pada tabel database.<br>2. Klik tombol aksi "Edit / Sunting".<br>3. Ubah salah satu atribut (contoh: Nama/Kapasitas).<br>4. Klik tombol "Simpan Perubahan".<br>5. Periksa kembali nilai kolom pada tabel. | Nilai data pada basis data dan antarmuka tabel berhasil diperbarui sesuai perubahan yang diinputkan pengguna. | Belum Diuji |
| | | | **4.4 Penghapusan Data (Delete):**<br>1. Cari rekaman data yang ingin dihapus.<br>2. Klik tombol aksi "Hapus".<br>3. Konfirmasi peringatan pada kotak dialog modal.<br>4. Periksa ketersediaan data pada tabel. | Kotak dialog konfirmasi pengamanan muncul; setelah disetujui, rekaman data terhapus permanen dari tabel dan basis data. | Belum Diuji |
| **5** | **Impor Data Excel (Bulk Import)** | Admin & Super Admin | **5.1 Impor Data Massal Excel (.xlsx):**<br>1. Buka menu Database.<br>2. Klik tombol "Import XLSX".<br>3. Unggah berkas Excel skenario uji (*template file*).<br>4. Tinjau *preview* validasi data tabular.<br>5. Klik tombol "Proses Impor". | Berkas berhasil dibaca; pratinjau data tampil tanpa galat pemetaan kolom; proses impor berjalan dengan notifikasi ringkasan (jumlah data sukses ditambahkan/diperbarui). | Belum Diuji |
| | | | **5.2 Log Riwayat Impor (Audit Trail):**<br>1. Buka menu Database.<br>2. Klik tombol "Log Riwayat Import".<br>3. Periksa baris riwayat aktivitas impor paling atas. | Tertera catatan audit komprehensif mencakup: nama berkas Excel yang diunggah, stempel waktu (*timestamp*), nama akun pengunggah, dan status keberhasilan. | Belum Diuji |
| **6** | **Ekspor Data ke Excel** | Admin & Super Admin | **6.1 Ekspor Data Tabular ke Format Spreadsheet:**<br>1. Buka menu Database pada entitas aktif.<br>2. Klik tombol "Export XLSX".<br>3. Tunggu hingga berkas terunduh otomatis.<br>4. Buka berkas Excel hasil unduhan.<br>5. Bandingkan jumlah baris dan nilai kolom antara Excel dan tabel sistem. | Berkas `.xlsx` berhasil diunduh secara utuh; struktur kolom rapi; jumlah baris data pada Excel identik dengan jumlah data aktif di sistem (*zero-loss*). | Belum Diuji |
| **7** | **Cadangan & Pemulihan (Backup & Restore)** | Admin & Super Admin | **7.1 Pembuatan Snapshot Basis Data (Backup):**<br>1. Masuk ke sub-menu "Backup & Restore".<br>2. Klik tombol "Buat Snapshot Sekarang".<br>3. Konfirmasi proses pencadangan.<br>4. Periksa daftar riwayat *snapshot*. | Sistem melakukan *dumping* data secara aman; berkas cadangan baru langsung terdaftar di tabel histori beserta stempel tanggal dan jam pembuatan. | Belum Diuji |
| | | | **7.2 Pemulihan Basis Data (Restore - Super Admin Only):**<br>1. Login dengan kredensial Super Admin.<br>2. Masuk ke menu Backup & Restore.<br>3. Pilih berkas *snapshot* target (atau *snapshot* uji).<br>4. Klik tombol "Pilih Untuk Restore".<br>5. Ketik/klik konfirmasi persetujuan risiko.<br>6. Klik "Jalankan Restore". | Sistem memproses pemulihan data relasional; muncul indikator progres dan notifikasi sukses pemulihan; seluruh relasi tabel sinkron kembali. | Belum Diuji |
| **8** | **Manajemen Akun Pengguna (User Management)** | Super Admin Only | **8.1 Tinjauan Direktori Pengguna:**<br>Buka menu "Manajemen User". | Daftar seluruh akun pengguna terdaftar ditampilkan lengkap dengan kolom *Username*, *Email*, *Role*, dan *Status*. | Belum Diuji |
| | | | **8.2 Pembuatan Akun Baru:**<br>1. Klik tombol "+ Tambah User".<br>2. Isi *username* (misal: `uat_test_user`), email (`uat_test_mbg@gmail.com`), dan peran `Admin`.<br>3. Klik "Simpan".<br>4. Salin kata sandi sementara yang digenerasikan. | Akun baru berhasil terdaftar di basis data; *popup* kata sandi awal tampil; akun dapat langsung digunakan untuk otentikasi login. | Belum Diuji |
| | | | **8.3 Penonaktifan (*Suspend*) & Reaktivasi Akun:**<br>1. Cari akun `uat_test_user`.<br>2. Alihkan status akun dari "Aktif" menjadi "Suspend".<br>3. Coba login menggunakan akun tersebut di jendela *incognito*.<br>4. Kembali ke Super Admin dan ubah status menjadi "Aktif".<br>5. Coba login ulang di peramban. | 1. Status akun berubah menjadi nonaktif/tersuspensi.<br>2. Percobaan login ditolak dengan pesan bahwa akun dinonaktifkan.<br>3. Status akun kembali normal.<br>4. Akun berhasil login kembali ke sistem. | Belum Diuji |
| | | | **8.4 Penyetelan Ulang Kata Sandi (Reset Password):**<br>1. Pada baris akun pengguna, klik tombol "Reset Password".<br>2. Masukkan kata sandi baru atau konfirmasi generator kata sandi.<br>3. Coba login menggunakan kata sandi baru tersebut pada tab baru. | Kata sandi pengguna berhasil diperbarui oleh Super Admin; pengguna dapat mengakses sistem menggunakan kata sandi baru tersebut. | Belum Diuji |
| **9** | **Halaman Analisis & Geospasial Lanjutan** | Admin & Editor | **9.1 Analisis Data Spasial & Pemetaan Beban:**<br>1. Buka menu navigasi "Analisis".<br>2. Perhatikan modul visualisasi data geospasial dan matriks jarak.<br>3. Lakukan interaksi (filter rute, *hover* titik, atau ubah parameter wilayah). | Antarmuka analisis analitik terbuka sempurna; grafik statistik dan layer peta analitik terintegrasi; label data interaktif muncul saat disorot kursor. | Belum Diuji |
| **10** | **Manajemen & Integrasi Kunci API (API Keys)** | Admin & Super Admin / Integrator | **10.1 Pembuatan Kunci API Baru (Create Key):**<br>1. Buka menu "API Keys" di *dashboard*.<br>2. Klik tombol "Buat API Key Baru".<br>3. Masukkan label nama (contoh: `Sistem Monitoring Disdik`).<br>4. Klik "Generate Kunci".<br>5. Salin *plaintext key* pada spanduk hijau (`mbg_...`).<br>6. Lakukan penyegaran (*refresh*) peramban.<br>7. Uji panggil API via Terminal/Postman: `GET /api/v1/integration/sppg` dengan *header* `X-API-Key: <kunci>`. | 1. Spanduk hijau menampilkan *plaintext key* utuh hanya satu kali.<br>2. Tombol salin berhasil menaruh token ke *clipboard*.<br>3. Setelah di-*refresh*, token *plaintext* disembunyikan demi keamanan; tabel hanya menampilkan prefiks (contoh: `mbg_8f2a...`) berstatus *Active*.<br>4. Panggilan API mengembalikan status **HTTP 200 OK** beserta payload JSON data SPPG. | Belum Diuji |
| | | | **10.2 Pencabutan (Revoke) & Regenerasi (Regenerate) Kunci API:**<br>1. Pada baris kunci aktif, klik "Revoke" dan konfirmasi pada modal.<br>2. Uji panggil API kembali dengan kunci yang dicabut.<br>3. Pada kunci lain, klik "Regenerate" dan salin token baru.<br>4. Uji panggil API dengan token lama dan token baru.<br>5. Periksa kolom "Terakhir Digunakan" pada tabel. | 1. Status kunci di tabel berubah menjadi **Revoked** (merah).<br>2. Permintaan API dengan kunci yang dicabut ditolak tegas (**HTTP 403 Forbidden**).<br>3. Pada regenerasi: token lama mati seketika (HTTP 403), sedangkan token baru aktif langsung (**HTTP 200 OK**).<br>4. Kolom stempel waktu "Terakhir Digunakan" diperbarui secara otomatis. | Belum Diuji |
| | | | **10.3 Dokumentasi API Interaktif (Swagger UI Open API):**<br>1. Buka URL `/api/v1/integration/docs` di peramban tanpa login akun *dashboard*.<br>2. Periksa kelengkapan kelompok *endpoint*.<br>3. Klik tombol "Authorize", masukkan API Key aktif, lalu tutup dialog.<br>4. Buka rincian `GET /sekolah`, klik "Try it out", lalu klik "Execute".<br>5. Periksa struktur respons data JSON. | 1. Halaman antarmuka Swagger UI terbuka untuk pengembang tanpa proteksi sesi web.<br>2. Tersedia 5 kelompok rute lengkap (`/sppg`, `/sekolah`, `/koperasi`, `/pasar`, `/buruan-sae`).<br>3. Eksekusi pengujian mengembalikan respons **HTTP 200 OK** langsung di antarmuka web.<br>4. Perlindungan privasi terjamin: data nomor telepon pribadi dan surel pengelola tidak diekspos dalam muatan respons. | Belum Diuji |

---

### Rekapitulasi Hasil Pengujian UAT

| ID Modul | Nama Modul Fungsional | Total Skenario Uji | Jumlah Lulus (Pass) | Jumlah Gagal (Fail) | Persentase Keberhasilan (%) |
| :---: | :--- | :---: | :---: | :---: | :---: |
| MOD-01 | Beranda Publik (Public Portal) | 10 | - | - | - |
| MOD-02 | Login & Pengelolaan Sesi | 3 | - | - | - |
| MOD-03 | Dashboard Utama & Grafik Analitik | 4 | - | - | - |
| MOD-04 | Manajemen Database (CRUD) | 4 | - | - | - |
| MOD-05 | Impor Data Excel (Bulk Import) | 2 | - | - | - |
| MOD-06 | Ekspor Data ke Excel | 1 | - | - | - |
| MOD-07 | Cadangan & Pemulihan (Backup & Restore) | 2 | - | - | - |
| MOD-08 | Manajemen Akun Pengguna | 4 | - | - | - |
| MOD-09 | Halaman Analisis & Geospasial | 1 | - | - | - |
| MOD-10 | Manajemen Kunci API (API Keys) | 3 | - | - | - |
| **TOTAL** | **Seluruh Modul Sistem** | **34** | **-** | **-** | **-%** |

---

### Kriteria Kelayakan Penerimaan Sistem (*Acceptance Criteria*)

1. **Diterima Penuh (Accepted)**: Tingkat kelulusan pengujian mencapai **≥ 95%**, dengan syarat seluruh modul prioritas tinggi (*Critical & High Severity*: Login, CRUD Database, Backup, dan Otorisasi API Key) berstatus **100% LULUS**.
2. **Diterima Bersyarat (Conditionally Accepted)**: Tingkat kelulusan mencapai **85% – 94%**, dengan catatan kegagalan hanya terjadi pada modul minor atau tampilan antarmuka (kosmetik) dan tidak mengganggu integritas transaksi basis data.
3. **Ditolak / Perbaikan Ulang (Rejected)**: Tingkat kelulusan **< 85%**, atau terdapat satu atau lebih modul kritis yang mengalami kegagalan fungsi (*system crash / data corruption*).

---

### Lembar Pengesahan Hasil Pengujian (Sign-Off Form)

Berdasarkan hasil pengujian yang telah dilaksanakan menggunakan skenario di atas, sistem dinyatakan:

$$\begin{bmatrix} \quad \end{bmatrix} \quad \textbf{DITERIMA PENUH} \qquad\qquad \begin{bmatrix} \quad \end{bmatrix} \quad \textbf{DITERIMA BERSYARAT} \qquad\qquad \begin{bmatrix} \quad \end{bmatrix} \quad \textbf{DITOLAK}$$

Catatan Evaluasi / Rekomendasi Perbaikan:
```text
....................................................................................................
....................................................................................................
....................................................................................................
```

Bandung, .................................... 2026

| Disiapkan Oleh (Pengembang): | Diverifikasi Oleh (Lead QA / Penguji): | Disetujui Oleh (Stakeholder / Instansi): |
| :---: | :---: | :---: |
| <br><br><br><u>( .................................................... )</u><br>Project Developer | <br><br><br><u>( .................................................... )</u><br>Lead UAT Tester | <br><br><br><u>( .................................................... )</u><br>Penanggung Jawab Sistem |

