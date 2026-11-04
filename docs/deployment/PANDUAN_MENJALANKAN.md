# Panduan Menjalankan MBG Bandung Dashboard

Dokumen ini menjelaskan cara menjalankan aplikasi MBG (Makan Bergizi Gratis) Kota Bandung untuk pengembangan dan penggunaan rutin.

Karena tahap instalasi awal (seperti impor data excel, npm install, dan seeding dummy users) **sudah selesai Anda lakukan**, langkah untuk menjalankan aplikasi sehari-hari sekarang menjadi jauh lebih praktis dan otomatis!

## Cara Paling Praktis (1-Click Run)

Anda tidak perlu lagi mengetik command manual di terminal. Kami telah menyediakan file **`START_ALL.bat`** di folder utama proyek.

1. Buka File Explorer ke folder proyek: `d:\KULIAH\Sem6\ProDS\ProDS`
2. **Klik 2x pada file `START_ALL.bat`**
3. Script ini akan secara otomatis membuka dua jendela terminal baru:
   * **Terminal 1:** Menjalankan Server Backend API (Express di `localhost:3001`)
   * **Terminal 2:** Menjalankan Server Frontend (Vite di `localhost:5173`)
4. Buka browser Anda dan akses: **http://localhost:5173**

> **💡 Catatan:** Anda hanya perlu menggunakan cara praktis ini untuk rutinitas selanjutnya. Pastikan saja *service* PostgreSQL di komputer Anda dalam keadaan menyala (biasanya PostgreSQL berjalan otomatis di background sejak komputer dinyalakan).

---

## Cara Manual (Alternatif Terpisah)

Jika Anda hanya ingin menjalankan salah satu sisi (misalnya sedang fokus memperbaiki *frontend* saja tanpa merestart *backend*), Anda bisa menjalankan file shortcut yang terpisah:

### 1. Menjalankan Backend API
* **Opsi A:** Klik 2x pada file `start-server.bat`.
* **Opsi B (Terminal):** Buka terminal baru, ketik `cd server` lalu jalankan `node index.js`.

### 2. Menjalankan Frontend React
* **Opsi A:** Klik 2x pada file `start-frontend.bat`.
* **Opsi B (Terminal):** Buka terminal baru di root folder, ketik `npm run dev`.

---

## Akun Uji Coba Login (Sistem RBAC)

Sistem aplikasi ini sudah dilengkapi pembatasan *Role-Based Access Control* (RBAC) dan perlindungan hashing Bcrypt (cost factor 12). Gunakan akun-akun bawaan ini di halaman login sesuai peran yang ingin Anda demokan:

| Peran (Role) | Username | Password Bawaan | Keterangan Hak Akses |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `changepass123` | **Akses Penuh** (Kelola User, Impor, Tambah, Edit, Hapus, dan Ekspor Excel) |
| **Super Admin** | `superadmin` | `changepass123` | **Akses Penuh** (Sama dengan Admin) |
| **Editor** | `editor` | `changepass123` | **Operasional Data** (Tambah, Edit, dan Ekspor Excel) |
| **Kepala SPPG**| `kepala` | `changepass123` | **Pengelola SPPG Terkait** (Hanya dapat mengubah unit SPPG miliknya; tidak dapat ekspor data kontak publik) |
| **Guest** | `guest` | `changepass123` | **Read-only** (Hanya melihat persebaran titik di peta) |

---

## Deployment ke Server Produksi

Untuk panduan lengkap rilis aplikasi ke server produksi atau VPS Universitas Katolik Parahyangan, silakan membaca dokumen:
👉 **[Panduan Lengkap Deployment VPS UNPAR](PANDUAN_DEPLOYMENT_VPS_UNPAR.md)**

---

## Troubleshooting

* **Muncul Error `password authentication failed`:** Pastikan password PostgreSQL Anda sama dengan yang ada di file `server/.env`.
* **Gagal Login / API Error:** Pastikan terminal yang menjalankan `start-server.bat` (Backend API) tidak tertutup atau mengalami crash. 
* **Database Kosong Kembali:** Database tidak akan kosong dengan sendirinya kecuali jika Anda menjalankan fitur penghapusan tabel. Selama Anda tidak melakukan format ulang database, data impor Excel yang kemarin akan tetap ada.
