# 7. Test Case & Quality Summary

Dokumen ini memuat skenario pengujian ideal (Test Cases) pada area fungsionalitas kritis yang sangat disarankan untuk dieksekusi secara manual maupun otomatis (menggunakan *Jest/Supertest* pada *backend* atau *Cypress* pada *frontend*) sebelum melakukan *deployment* rilis produksi.

## 7.1 Area Pengujian: Keamanan Akses (Autentikasi)
Fokus: Menjamin bahwa sistem tidak bisa dimasuki tanpa izin otorisasi yang valid.

| ID Uji | Skenario yang Diuji | Prasyarat (Pre-condition) | Langkah-langkah | Hasil yang Diharapkan (Expected Result) |
| :--- | :--- | :--- | :--- | :--- |
| **TC-AUTH-01** | *Login dengan kredensial valid* | Akun pengguna aktif | Memasukkan `username` & `password` valid ke form login > Tekan tombol Masuk. | Sistem mengembalikan *HTTP 200 OK* dengan token JWT dan memindahkan pengguna ke layar *Dashboard*. |
| **TC-AUTH-02** | *Login dengan kredensial salah* | - | Memasukkan `password` acak (salah) > Tekan Masuk. | Sistem menolak masuk (*HTTP 401 Unauthorized*). Pesan notifikasi "Kredensial tidak valid" muncul. |
| **TC-AUTH-03** | *Akses Endpoint Terproteksi* | Tanpa token otorisasi | Mengirim *request GET* ke `/api/sppg` tanpa membawa *Header Authorization*. | Sistem secara keras menolak *request* (*HTTP 403 Forbidden* / *401 Unauthorized*). |

## 7.2 Area Pengujian: Integritas Data Relasional (CRUD)
Fokus: Memastikan relasi *Foreign Key* dan mekanisme validasi berjalan.

| ID Uji | Skenario yang Diuji | Prasyarat (Pre-condition) | Langkah-langkah | Hasil yang Diharapkan (Expected Result) |
| :--- | :--- | :--- | :--- | :--- |
| **TC-DATA-01** | *Create Sasaran tanpa SPPG* | Login sebagai Admin | Menambah data titik Sasaran baru, namun *field* `id_sppg` dikosongkan. | Sistem/DB menolak (Error Constraint). Validasi API harus mengembalikan *HTTP 400 Bad Request* bahwa "SPPG wajib diisi". |
| **TC-DATA-02** | *Delete SPPG yang Sedang Aktif* | Ada SPPG dengan > 1 Sasaran | Melakukan *Request DELETE* ke satu SPPG yang masih memiliki banyak Sasaran terhubung kepadanya. | Skema *Cascading* (jika *ON DELETE CASCADE*) memicu penghapusan Sasaran otomatis ATAU sistem menolak penghapusan (*Restrict*). |
| **TC-DATA-03** | *History Logging Triggered* | - | Melakukan *Request PUT* (ubah `jumlahPorsi`) pada tabel Sasaran. | Sistem mencatat histori di tabel `log_sasaran` dengan kolom `valSebelum` dan `valSesudah` yang tepat. |

## 7.3 Area Pengujian: Validasi Ekspor/Impor (CSV/Excel)
Fokus: Memastikan manipulasi data massal tidak merusak tabel utama.

| ID Uji | Skenario yang Diuji | Prasyarat (Pre-condition) | Langkah-langkah | Hasil yang Diharapkan (Expected Result) |
| :--- | :--- | :--- | :--- | :--- |
| **TC-IMP-01** | *Upload Format Salah* | - | Upload file berekstensi `.pdf` atau `.txt` ke *endpoint* Import Excel. | API menolak *file upload* dan mengembalikan respon *HTTP 415 Unsupported Media Type*. |
| **TC-IMP-02** | *Kolom Wajib Kosong di Excel* | File `.xlsx` | Mengunggah dokumen Excel valid tetapi *row* (baris) data tertentu kehilangan *field* `Nama` atau `Latitude`. | Modul *parser* menangkap anomali (Data *row* diabaikan atau proses di-*rollback*) dan memberi notifikasi ke pengguna baris mana yang gagal. |

## 7.4 Area Pengujian: Rendering Geospasial
Fokus: Menguji batas toleransi library peta (*MapLibre/deck.gl*).

| ID Uji | Skenario yang Diuji | Prasyarat (Pre-condition) | Langkah-langkah | Hasil yang Diharapkan (Expected Result) |
| :--- | :--- | :--- | :--- | :--- |
| **TC-GEO-01** | *Plotting Out-of-Bounds* | Login sebagai Admin | Menambah SPPG dengan latitude `999` dan longitude `999` (tidak wajar). | *Frontend Map* mengabaikan titik ekstrem, namun validasi *Backend* (jika dipasang) seharusnya menolak input *Latitude* lebih dari 90 derajat. |
| **TC-GEO-02** | *Kinerja Render Peta* | Terdapat 1,000 titik Sasaran | Membuka halaman Dashboard (WebGIS). | Browser dapat me-*render* keseluruhan titik tanpa *freeze* (batas *Lag*) dalam waktu kurang dari 3 detik (berkat performa GPU *deck.gl*). |
