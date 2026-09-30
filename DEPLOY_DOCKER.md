# 🚀 Panduan Deployment dengan Docker

Aplikasi **MBG Bandung Dashboard** kini sudah sepenuhnya terintegrasi dengan **Docker & Docker Compose**. 

Dengan arsitektur ini:
1. **Frontend (React 19)**: Dibuild dan disajikan oleh **Nginx Alpine** (sangat cepat & hemat resource).
2. **Backend (Express Node 20)**: Berjalan otomatis melakukan migrasi database lalu melayani REST API.
3. **Database (PostgreSQL 16)**: Berjalan dengan *volume persisten* (`postgres_data`) sehingga data Anda tidak akan hilang meski container direstart atau dihentikan.
4. **Nginx Reverse Proxy**: Mengarahkan semua request `/api` ke backend secara internal tanpa ada masalah CORS.

---

## 📋 Prasyarat
Pastikan di komputer Anda atau di server VPS sudah terinstal:
- **Docker Engine** (v20.10+)
- **Docker Compose** (v2.0+)

---

## ⚡ Langkah Cepat (1 Menit)

### 1. Salin Konfigurasi Environment
Di folder utama proyek, buat file `.env` dari template:
```bash
cp .env.docker.example .env
```
*(Opsional: Edit file `.env` untuk mengganti password database atau kunci JWT)*

### 2. Jalankan Seluruh Sistem
Cukup jalankan perintah:
```bash
docker compose up -d --build
```

Docker akan otomatis:
* Mendownload image PostgreSQL 16
* Mem-build image Backend Node.js 20
* Mem-build Frontend React & menyiapkannya di Nginx
* Menunggu database siap, lalu otomatis menjalankan migrasi skema tabel
* Membuka web aplikasi di port **80** (atau sesuai `WEB_PORT` di `.env`)

### 3. Buka Aplikasi di Browser
Buka browser dan akses:
```
http://localhost
```
*(Atau ganti `localhost` dengan IP Public VPS Anda jika di-deploy di cloud)*

---

## 🛠️ Perintah Berguna Sehari-hari

| Kebutuhan | Perintah |
|---|---|
| **Melihat status container** | `docker compose ps` |
| **Melihat log backend** | `docker compose logs -f backend` |
| **Melihat log frontend/nginx** | `docker compose logs -f frontend` |
| **Melihat log database** | `docker compose logs -f db` |
| **Menghentikan aplikasi** | `docker compose down` |
| **Restart aplikasi** | `docker compose restart` |
| **Rebuild setelah ada perubahan kode** | `docker compose up -d --build` |

---

## 💾 Backup & Restore Database PostgreSQL

### Backup Database ke File .sql:
```bash
docker exec -t mbg_postgres pg_dump -U postgres mbg_bandung > backup_mbg_$(date +%Y%m%d).sql
```

### Restore Database dari File .sql:
```bash
cat backup_mbg.sql | docker exec -i mbg_postgres psql -U postgres -d mbg_bandung
```

---

## 🔒 Konfigurasi HTTPS (SSL Let's Encrypt) di Server VPS

Saat aplikasi dideploy ke server VPS dengan nama domain Anda sendiri (misal: `mbg.bandungkota.go.id`), Anda bisa mengaktifkan SSL HTTPS gratis dari Let's Encrypt dengan 1 perintah:

### 1. Pastikan Domain Sudah Diarahkan
Pastikan DNS Record domain Anda (A Record) sudah mengarah ke IP Publik VPS Anda.

### 2. Jalankan Script SSL Otomatis
Di terminal VPS Anda, jalankan:
```bash
chmod +x init-ssl.sh
./init-ssl.sh nama-domain-anda.com email-anda@gmail.com
```

Script akan otomatis:
1. Melakukan verifikasi domain ke server Let's Encrypt via ACME challenge di port 80.
2. Menerbitkan sertifikat SSL resmi (`fullchain.pem` & `privkey.pem`).
3. Mengaktifkan Nginx HTTPS di port 443 dengan keamanan rating A+.
4. Mengaktifkan redirect otomatis dari HTTP (`http://`) ke HTTPS (`https://`).
5. Memasang container `certbot` yang otomatis memperbarui sertifikat setiap 12 jam (bebas masa kedaluwarsa).
