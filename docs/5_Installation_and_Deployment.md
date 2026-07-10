# 5. Panduan Instalasi dan Deployment

Dokumen ini berisi panduan teknis langkah demi langkah untuk melakukan instalasi lokal di mesin pengembang, serta strategi untuk melakukan rilis aplikasi (Deployment) ke *production*.

## 5.1 Prasyarat Sistem (Prerequisites)
Pastikan spesifikasi mesin (komputer/server) telah terpasang:
*   **Node.js**: Minimal versi `v18.x` atau lebih baru. Disarankan mengatur *Node Version Manager (NVM)*.
*   **NPM / Yarn**: Package manager bawaan Node.js.
*   **Git**: Untuk *version control* dan proses tarikan sumber (*pull*).
*   **Database Cloud**: Akun [Supabase](https://supabase.com) untuk *hosting* PostgreSQL (bisa diganti PostgreSQL lokal jika dibutuhkan).

---

## 5.2 Setup Variabel Lingkungan (Environment Variables)

Proyek ini dipisah menjadi Backend (direktori `server/`) dan Frontend (direktori utama). Kedua bagian membutuhkan konfigurasi terpisah.

### A. Konfigurasi Backend (`server/.env`)
Salin file `.env.example` menjadi `.env` di dalam folder `server/`:
```bash
# Buka terminal dan masuk ke folder server
cd server
cp .env.example .env
```
Sesuaikan nilainya:
```env
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres
JWT_SECRET=super_secret_key_anda
ALLOWED_ORIGINS=http://localhost:5173
```

### B. Konfigurasi Frontend (`.env`)
Di direktori paling luar aplikasi, salin `.env.example` ke `.env`:
```bash
cp .env.example .env
```
Sesuaikan nilainya:
```env
# URL Backend (tanpa trailing slash)
VITE_API_URL=http://localhost:3000
NODE_ENV=development
```

---

## 5.3 Menjalankan Proyek Secara Lokal

1. **Instalasi Modul Backend & Frontend:**
   Buka terminal di root (direktori luar):
   ```bash
   npm install       # Install module frontend
   cd server
   npm install       # Install module backend
   cd ..
   ```

2. **Inisialisasi Database (Hanya Sekali):**
   ```bash
   cd server
   npm run migrate   # Akan membuat tabel DDL dasar jika tabel users belum ada
   cd ..
   ```

3. **Menjalankan Keduanya Bersamaan:**
   Aplikasi dirancang agar berjalan serentak (Port `5173` untuk Frontend Vite, `3000` untuk Express.js):
   ```bash
   npm run dev:full
   ```
   > [!TIP]
   > Frontend dapat diakses melalui `http://localhost:5173` dan Server di `http://localhost:3000`.

---

## 5.4 Strategi Deployment (Production)

Proyek ini dioptimalkan untuk berjalan di dua jenis layanan *Platform-as-a-Service (PaaS)*:

### A. Deployment Backend (Railway / Vercel)
*   Berkas utama backend menggunakan `server/server.js` atau `server/index.js`.
*   Jika di *deploy* ke Railway, hubungkan repository GitHub, atur konfigurasi _Root Directory_ ke `/server`, lalu jalankan *command* `npm run start`.
*   Konfigurasi otomatis tersedia pada file `railway.toml`.

### B. Deployment Frontend (Cloudflare Pages / Vercel)
*   *Frontend* berupa *Static Site Generation / Single Page Application* yang dibangun oleh **Vite**.
*   **Build Command**: `npm run build`
*   **Output Directory**: `dist`
*   Pastikan di *Settings* Cloudflare/Vercel mengatur *Environment Variable* `VITE_API_URL` mengarah ke URL Publik dari *Backend* yang baru di-*deploy*.
