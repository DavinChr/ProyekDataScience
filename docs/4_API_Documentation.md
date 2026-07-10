# 4. Dokumentasi API (Application Programming Interface)

Dokumen ini memuat daftar *endpoint* REST API yang disediakan oleh Backend Express.js untuk diakses oleh antarmuka Frontend (React). Seluruh *request* kecuali proses otentikasi wajib menyertakan header otorisasi.

**Base URL:** `http://localhost:3000/api` (Local) atau URL produksi (misal Railway).
**Header Standar (Jika butuh token):**
`Authorization: Bearer <JWT_TOKEN>`

---

## 4.1 Modul Autentikasi (Auth)

| Method | Endpoint | Keterangan | Butuh Token? |
| :--- | :--- | :--- | :---: |
| `POST` | `/auth/login` | Melakukan proses masuk (login). Membutuhkan *payload* `username` dan `password`. Mengembalikan `token`. | ❌ |
| `POST` | `/auth/reset-password` | Mereset kata sandi pengguna ke kata sandi awal/default. | ✅ |

---

## 4.2 Modul Manajemen SPPG

| Method | Endpoint | Keterangan | Butuh Token? |
| :--- | :--- | :--- | :---: |
| `GET` | `/sppg` | Mengambil semua daftar SPPG. Mendukung parameter *query* (contoh: filter berdasarkan kelurahan). | ✅ |
| `GET` | `/sppg/:id` | Mengambil detail spesifik satu SPPG berdasarkan parameter `id`. | ✅ |
| `POST` | `/sppg` | Membuat data SPPG baru. Payload mencakup nama, alamat, id_kelurahan, koordinat, dll. | ✅ |
| `PUT` | `/sppg/:id` | Mengubah (update) keseluruhan data SPPG spesifik berdasarkan `id`. Memicu *Audit Logging*. | ✅ |
| `DELETE` | `/sppg/:id` | Menghapus data SPPG spesifik. | ✅ |

---

## 4.3 Modul Manajemen Sasaran

| Method | Endpoint | Keterangan | Butuh Token? |
| :--- | :--- | :--- | :---: |
| `GET` | `/sasaran` | Mengambil seluruh daftar Sasaran penerima distribusi. | ✅ |
| `GET` | `/sasaran/:id` | Mengambil detail Sasaran spesifik berdasarkan parameter `id`. | ✅ |
| `POST` | `/sasaran` | Menambahkan titik Sasaran baru yang terikat pada sebuah SPPG. | ✅ |
| `PUT` | `/sasaran/:id` | Memperbarui atribut data titik Sasaran. Memicu *Audit Logging*. | ✅ |
| `DELETE` | `/sasaran/:id` | Menghapus titik Sasaran dari sistem. | ✅ |

---

## 4.4 Modul Wilayah & Lokasi (Location)

| Method | Endpoint | Keterangan | Butuh Token? |
| :--- | :--- | :--- | :---: |
| `GET` | `/location/kecamatan` | Mengambil daftar kecamatan (sebagai master data dropdown). | ✅ |
| `GET` | `/location/kelurahan` | Mengambil daftar kelurahan berdasarkan ID kecamatan. | ✅ |

---

## 4.5 Modul Metrik dan Laporan (Dashboard)

| Method | Endpoint | Keterangan | Butuh Token? |
| :--- | :--- | :--- | :---: |
| `GET` | `/dashboard/metrics` | Menarik agregasi data ringkas (Total SPPG, Total Sasaran terlayani, dll) untuk ditayangkan di layar utama. | ✅ |
| `POST` | `/import-export/import/sppg` | Mengunggah dan memproses file CSV/XLSX untuk penambahan banyak SPPG sekaligus. | ✅ |
| `GET` | `/import-export/export/sppg` | Mengunduh data SPPG dalam format `.xlsx`. | ✅ |
