 l# 5. Panduan Instalasi dan Deployment

Dokumen ini berisi panduan teknis langkah demi langkah untuk melakukan instalasi lokal di mesin pengembang, serta strategi untuk melakukan rilis aplikasi (Deployment) ke *production*.

## 5.1 Prasyarat Sistem (Prerequisites)
Pastikan spesifikasi mesin (komputer/server) telah terpasang:
*   **Node.js**: Minimal versi `v18.x` atau lebih baru. Disarankan mengatur *Node Version Manager (NVM)*.
*   **NPM / Yarn**: Package manager bawaan Node.js.
*   **Git**: Untuk *version control* dan proses tarikan sumber (*pull*).
*   **Database**: PostgreSQL versi 15, 16, atau 17 (bisa menggunakan Docker container bawaan `postgres:17` atau PostgreSQL lokal/server terdedikasi).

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
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/mbg_bandung
JWT_SECRET=super_secret_key_anda
JWT_REFRESH_SECRET=super_refresh_secret_anda
API_KEY_HMAC_SECRET=super_hmac_secret_anda_min_32_chars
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
   # Untuk pengguna Windows atau cross-platform
   npm run dev:full

   # Khusus pengguna Linux/Ubuntu, dapat menggunakan script Bash:
   ./START_ALL.sh
   ```
   > [!TIP]
   > Frontend dapat diakses melalui `http://localhost:5173` dan Server di `http://localhost:3000`.

---

## 5.4 Strategi Deployment (Production)

Proyek ini mendukung deployment menggunakan **Docker Container Stack (Production VPS)** maupun layanan **Platform-as-a-Service (PaaS)**.

### A. Deployment Resmi VPS UNPAR (Sangat Direkomendasikan)
Untuk panduan instalasi komprehensif, arsitektur multi-container (`db`, `backend`, `frontend`, `certbot`), firewall UFW, perizinan SSL HTTPS domain kampus UNPAR, dan backup otomatis, silakan merujuk ke dokumen khusus:
👉 **[Panduan Lengkap Deployment VPS UNPAR](deployment/PANDUAN_DEPLOYMENT_VPS_UNPAR.md)**

Ringkasan langkah cepat di VPS Ubuntu:
```bash
# Clone dan masuk ke folder proyek
git clone https://github.com/davinchr/ProyekDataScience.git /opt/mbg-bandung
cd /opt/mbg-bandung

# Siapkan variabel lingkungan
cp .env.example .env
cp server/.env.example server/.env

# Jalankan seluruh stack (Database PostgreSQL 17, Backend Node non-root, Frontend Nginx non-root, Certbot SSL)
docker compose up -d --build
```

### B. Deployment Backend dengan Docker Mandiri (Self-Hosted Ubuntu)
Backend telah dilengkapi berkas container `server/Dockerfile` dan `server/docker-compose.yml`.

1. **Instalasi Docker di Ubuntu Server:**
   ```bash
   sudo apt update
   sudo apt install docker.io docker-compose-v2 -y
   sudo usermod -aG docker $USER
   ```
2. **Jalankan Container Backend:**
   ```bash
   cd server
   cp .env.example .env  # Isikan variabel lingkungan produksi
   docker compose up -d --build
   
   # Alternatif jalankan sebagai daemon tanpa docker (hanya untuk Linux):
   # ./start-server.sh
   ```
3. **Konfigurasi Akses Publik (Cloudflare Tunnel):**
   ```bash
   # Install cloudflared CLI
   curl -L --output cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
   sudo dpkg -i cloudflared.deb

   # Jalankan tunnel ke port backend (3000)
   cloudflared tunnel --url http://localhost:3000
   ```
   > [!NOTE]
   > Cloudflare akan menghasilkan URL publik berenkripsi HTTPS (contoh: `https://[tunnel-id].trycloudflare.com`). Gunakan URL ini sebagai `VITE_API_URL` pada frontend.

### B. Deployment Backend via PaaS (Railway / Render)
*   Berkas utama backend menggunakan `server/server.js`.
*   Jika di-deploy ke Railway/Render, hubungkan repository GitHub, atur *Root Directory* ke `/server`, lalu tentukan *start command*: `npm run start`.
*   Konfigurasi otomatis Railway tersedia pada berkas `server/railway.toml`.

### C. Deployment Frontend (Cloudflare Pages / Vercel)
*   *Frontend* berupa *Single Page Application (SPA)* berbasis **Vite**.
*   **Build Command**: `npm run build`
*   **Output Directory**: `dist`
*   **Routing Fallback**: Karena aplikasi menggunakan `react-router-dom` (BrowserRouter), file `public/_redirects` (yang berisi `/* /index.html 200`) telah disediakan untuk mencegah *Error 404 Not Found* saat *refresh* halaman di Cloudflare Pages.
*   Pastikan di *Environment Variables* Vercel/Cloudflare Pages memasukkan:
    *   `VITE_API_URL`: URL publik backend (hasil Cloudflare Tunnel atau Railway/Render).

### D. Publikasi Cepat untuk Development (Ngrok / Localtunnel)
Jika Anda ingin mempublikasikan backend lokal Anda ke internet tanpa harus *setup* server *production*, Anda dapat menggunakan **Ngrok** atau **Localtunnel**.
* Frontend secara bawaan telah mengonfigurasi header `bypass-tunnel-reminder: true` dan `ngrok-skip-browser-warning: true` pada setiap request API untuk melewati halaman peringatan secara otomatis.
* Anda cukup menjalankan perintah tunnel di direktori backend: `npx localtunnel --port 3000` atau `ngrok http 3000`.
* URL publik yang didapatkan lalu dapat disalin ke dalam nilai variabel `VITE_API_URL` pada berkas `.env` frontend.

