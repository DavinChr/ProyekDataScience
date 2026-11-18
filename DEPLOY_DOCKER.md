# 🚀 Panduan Deployment dengan Docker (Hardened & Production-Ready)

Aplikasi **MBG Bandung Dashboard** kini sudah sepenuhnya terintegrasi dengan **Docker & Docker Compose** dengan standar keamanan tinggi (*Defense in Depth*). 

Dengan arsitektur ini:
1. **Frontend (React 19)**: Dibuild dan disajikan oleh **Nginx Alpine** unprivileged user (`nginx`), dilengkapi proteksi **Rate Limiting (Anti-DDoS / Brute-force)** dan **Anti-Slowloris**.
2. **Backend (Express Node 22)**: Berjalan sebagai non-root (`node`), kode aplikasi diproteksi *read-only* untuk mencegah modifikasi/injeksi kode, migrasi database otomatis, dan pembatasan resource.
3. **Database (PostgreSQL 17)**: Berjalan di **jaringan internal terisolasi (`backend_net`, `internal: true`)** tanpa eksposur port ke internet sama sekali.
4. **Automated Weekly Backup (`mbg_backup`)**: Container terjadwal mandiri yang mencadangkan database setiap hari Minggu pukul 02:00 WIB ke volume terisolasi dengan rotasi otomatis 30 hari.
5. **Log Rotation**: Semua container dibatasi maksimal log 30MB (3 berkas @ 10MB) agar aman untuk server VPS berbasis HDD.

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
*(Wajib: Edit file `.env` untuk menyetel password database, JWT secrets, dan MFA encryption key)*

### 2. Jalankan Seluruh Sistem
Cukup jalankan perintah:
```bash
docker compose up -d --build
```

Docker akan otomatis:
* Mem-build image Backend Node.js 22 dan Frontend Nginx
* Menginisialisasi PostgreSQL 17 di internal network
* Menjalankan migrasi skema tabel secara otomatis
* Menjalankan daemon backup mingguan
* Membuka web aplikasi di port **80** (atau sesuai `WEB_PORT` di `.env`)

### 3. Buka Aplikasi di Browser
Buka browser dan akses:
```
http://localhost
```
*(Atau ganti `localhost` dengan IP Public VPS Anda jika di-deploy di cloud)*

---

## 🛡️ Arsitektur Keamanan Container

| Lapisan | Implementasi Keamanan |
|---|---|
| **Pemisahan Jaringan** | `backend_net` bertipe `internal: true`. Container database tidak dapat dijangkau dari luar atau dari internet. Hanya container `backend` dan `db_backup` yang dapat berkomunikasi dengan database. |
| **Hak Istimewa Minimal** | `security_opt: [no-new-privileges:true]` aktif pada seluruh container. Seluruh Linux Capabilities dicabut (`cap_drop: ALL`). |
| **Non-Root Execution** | Nginx berjalan sebagai user `nginx`, Backend berjalan sebagai user `node`. |
| **Read-Only Code Protection** | Source code backend diatur hak milik `root:node` dengan izin `750`. Proses Node.js tidak memiliki izin menulis/mengubah kode aplikasi sendiri. |
| **Rate Limiting & Anti-DDoS** | Nginx membatasi 30 req/detik (burst 50) untuk API umum dan 5 req/detik (burst 10) untuk endpoint login/MFA. Maksimal 20 koneksi simultan per IP. |
| **Stabilisasi HDD VPS** | Kuota memori & CPU dialokasikan secara eksplisit (`deploy.resources.limits`). Docker log rotation otomatis mencegah disk kepenuhan. |

---

## 🛠️ Perintah Berguna Sehari-hari

| Kebutuhan | Perintah |
|---|---|
| **Melihat status container** | `docker compose ps` |
| **Melihat log backend** | `docker compose logs -f backend` |
| **Melihat log frontend/nginx** | `docker compose logs -f frontend` |
| **Melihat log database** | `docker compose logs -f db` |
| **Melihat log backup otomatis** | `docker compose logs -f db_backup` |
| **Menghentikan aplikasi** | `docker compose down` |
| **Restart aplikasi** | `docker compose restart` |
| **Rebuild setelah ada perubahan kode** | `docker compose up -d --build` |

---

## 💾 Pencadangan & Pemulihan Database

### 1. Pencadangan Otomatis (Default):
Container `mbg_backup` otomatis menjalankan script `/backup.sh` setiap Minggu pukul 02:00 WIB. File cadangan disimpan di volume `postgres_backups` dengan retensi 30 hari.

### 2. Menjalankan Backup Manual Kapan Saja:
```bash
docker compose exec db_backup /bin/sh /backup.sh
```

### 3. Ekspor File Backup ke Host:
```bash
docker compose cp db_backup:/backups ./my_local_backups
```

### 4. Restore Database dari File .sql.gz:
```bash
gunzip < backup_file.sql.gz | docker exec -i mbg_postgres psql -U postgres -d mbg_bandung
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
3. Mengaktifkan Nginx HTTPS di port 443 dengan konfigurasi A+ SSL Labs.
4. Mengaktifkan redirect otomatis dari HTTP (`http://`) ke HTTPS (`https://`).
5. Memasang container `certbot` yang otomatis memperbarui sertifikat setiap 12 jam.
