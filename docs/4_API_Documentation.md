# 4. Dokumentasi API (Application Programming Interface)

> [!NOTE]
> Dokumen ini merupakan bagian dari **[4. Dokumentasi Teknis Sistem](file:///d:/KULIAH/Sem7/ProDS/ProyekDataScience/docs/4_Dokumentasi_Teknis_Sistem.md)** yang memuat spesifikasi lengkap arsitektur backend, frontend, otentikasi JWT, RBAC, spasial, dan pemeliharaan sistem.

Dokumen ini memuat daftar *endpoint* REST API yang disediakan oleh Backend Express.js untuk diakses oleh antarmuka Frontend (React). Seluruh *request* kecuali proses otentikasi awal wajib menyertakan header otorisasi.

**Base URL:** `http://localhost:3000/api` (Local) atau URL produksi (misal Railway).  
**Header Standar (Jika membutuhkan token):**  
`Authorization: Bearer <JWT_TOKEN>`  
`Content-Type: application/json`

---

## 4.1 Modul Autentikasi & Keamanan Sesi (`/auth`)

| Method | Endpoint | Keterangan | Butuh Token? | Minimum Role |
| :--- | :--- | :--- | :---: | :--- |
| `POST` | `/auth/login` | Melakukan otentikasi akun. Payload: `username`, `password`. Mengembalikan token JWT & detail user. | ❌ | Publik |
| `GET` | `/auth/me` | Memverifikasi token aktif & pemantauan sesi proaktif (*silent refresh*). | ✅ | Semua Role |
| `POST` | `/auth/change-password` | Memperbarui kata sandi pengguna secara aman terikat pada ID token aktif (`req.userId`). | ✅ | Semua Role |
| `POST` | `/auth/logout` | Keluar sesi dan memasukkan JTI token ke `token_blacklist`. | ✅ | Semua Role |

---

## 4.2 Modul Manajemen User (`/users`)

| Method | Endpoint | Keterangan | Butuh Token? | Minimum Role |
| :--- | :--- | :--- | :---: | :--- |
| `GET` | `/users` | Mengambil seluruh daftar pengguna terdaftar. | ✅ | Superadmin |
| `POST` | `/users/create` | Membuat pengguna baru beserta kata sandi sementara. | ✅ | Superadmin |
| `POST` | `/users/toggle-active` | Mengubah status aktif/non-aktif pengguna. | ✅ | Superadmin |
| `POST` | `/users/reset-password` | Reset kata sandi pengguna kembali ke bawaan (`changepass123`). | ✅ | Superadmin |

---

## 4.3 Modul Manajemen SPPG (`/sppg`)

| Method | Endpoint | Keterangan | Butuh Token? | Minimum Role |
| :--- | :--- | :--- | :---: | :--- |
| `GET` | `/sppg` | Mengambil seluruh daftar SPPG. Mendukung query filter (`id_kelurahan`, `isActive`). | ✅ | Semua Role |
| `GET` | `/sppg/:id` | Mengambil detail lengkap spesifik satu SPPG berdasarkan `id`. | ✅ | Semua Role |
| `POST` | `/sppg` | Membuat data SPPG baru. Payload: nama, alamat, kelurahan, koordinat, jam masak. | ✅ | Editor, Admin |
| `PUT` | `/sppg/:id` | Memperbarui data SPPG. Memicu *audit logging* ke `log_sppg`. | ✅ | Editor, Admin, Kepala |
| `DELETE` | `/sppg/:id` | Menghapus data SPPG spesifik dari sistem. | ✅ | Admin, Superadmin |

---

## 4.4 Modul Manajemen Sasaran (`/sasaran`)

| Method | Endpoint | Keterangan | Butuh Token? | Minimum Role |
| :--- | :--- | :--- | :---: | :--- |
| `GET` | `/sasaran` | Mengambil seluruh daftar sekolah sasaran penerima porsi. | ✅ | Semua Role |
| `GET` | `/sasaran/:id` | Mengambil detail spesifik satu lokasi sasaran. | ✅ | Semua Role |
| `POST` | `/sasaran` | Menambahkan titik sasaran baru yang terikat pada relasi SPPG. | ✅ | Editor, Admin |
| `PUT` | `/sasaran/:id` | Memperbarui atribut titik sasaran. Memicu *audit logging* ke `log_sasaran`. | ✅ | Editor, Admin |
| `DELETE` | `/sasaran/:id` | Menghapus titik sasaran dari sistem. | ✅ | Admin, Superadmin |

---

## 4.5 Modul Wilayah & Master Data (`/location`)

| Method | Endpoint | Keterangan | Butuh Token? | Minimum Role |
| :--- | :--- | :--- | :---: | :--- |
| `GET` | `/location/kecamatan` | Mengambil master data seluruh daftar kecamatan Kota Bandung. | ✅ | Semua Role |
| `GET` | `/location/kelurahan` | Mengambil daftar kelurahan (Filter opsional `id_kecamatan`). | ✅ | Semua Role |
| `GET` | `/location/buruan-sae` | Mengambil data spasial titik Buruan Sae (Pertanian Kota). | ✅ | Semua Role |
| `GET` | `/location/pasar` | Mengambil data spasial titik Pasar Tradisional. | ✅ | Semua Role |
| `GET` | `/location/koperasi` | Mengambil data spasial titik Koperasi. | ✅ | Semua Role |

---

## 4.6 Modul Dashboard Metrik & Bulk Impor/Ekspor (`/dashboard`, `/export`, `/import`, `/version`)

| Method | Endpoint | Keterangan | Butuh Token? | Minimum Role |
| :--- | :--- | :--- | :---: | :--- |
| `GET` | `/dashboard/metrics` | Menarik agregasi data ringkas (Total SPPG, Total Sasaran, Total Porsi) untuk dashboard. | ✅ | Semua Role |
| `GET` | `/export/xlsx` | Mengunduh file Excel lengkap data distribusi dan logistik (Dilindungi izin `export` & sanitasi formula). | ✅ | Editor, Admin, Superadmin |
| `POST` | `/import/excel` | Unggah massal berkas fisik `.xlsx` (Pipeline V1 multipart dengan proteksi Zip Bomb 50MB). | ✅ | Admin, Superadmin |
| `POST` | `/import/v2` | Unggah massal payload JSON hasil parsing frontend (Pipeline V2 atomic transaction). | ✅ | Admin, Superadmin |
| `GET` | `/import/template` | Mengunduh berkas template Excel kosong untuk pengisian data. | ❌ | Publik / Semua Role |
| `GET` | `/import/logs` | Mengambil riwayat *audit trail* impor massal dari `import_logs`. | ✅ | Admin, Superadmin |
| `GET` | `/version` | Metadata versi aplikasi dan build date. | ✅ | Admin, Superadmin |
