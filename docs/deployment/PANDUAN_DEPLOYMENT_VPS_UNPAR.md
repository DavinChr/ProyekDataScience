# Panduan Lengkap Deployment Sistem MBG Bandung ke VPS UNPAR

Dokumen ini merupakan panduan teknis operasional resmi untuk melakukan instalasi, konfigurasi, dan rilis (*production deployment*) sistem **Dashboard MBG Bandung** (Monitoring Makanan Bergizi Gratis) pada infrastruktur **Virtual Private Server (VPS) Universitas Katolik Parahyangan (UNPAR)**.

---

## 1. Arsitektur & Spesifikasi Infrastruktur

### 1.1 Topologi Layanan (Docker Containerized Stack)
Aplikasi dijalankan dalam arsitektur terisolasi (*multi-container*) menggunakan Docker Compose yang tergabung dalam satu jaringan privat (`mbg_network`):

```mermaid
flowchart TD
    Client(["Pengguna / Browser Internet"]) -->|HTTPS :443 / HTTP :80| NginxFront["Container: mbg_frontend\n(Nginx Alpine - Non-Root)\nReverse Proxy + Static SPA"]
    
    subgraph PrivateNetwork ["Docker Network: mbg_network (Isolated)"]
        NginxFront -->|Proxy Pass /api/| NodeBack["Container: mbg_backend\n(Express.js / Node 20 - User: node)"]
        NodeBack -->|TCP :5432 Internal| PostgresDB[("Container: mbg_postgres\n(PostgreSQL 17 Engine)")]
        
        Certbot["Container: mbg_certbot\n(Let's Encrypt Auto-Renewal)"] -.->|Shared Volume: certbot_conf| NginxFront
    end
    
    subgraph StorageVolumes ["Persistent Storage (Host VPS)"]
        PostgresDB --- VolDB[("Volume: postgres_data\n(/var/lib/postgresql/data)")]
        NodeBack --- VolUpload["Volume: backend_uploads\n(/app/uploads)"]
        NodeBack --- VolStorage["Host Bind: ./server/storage\n(/app/storage/backups)"]
    end
```

### 1.2 Spesifikasi Minimum Server (VPS UNPAR)
| Komponen | Spesifikasi Rekomendasi | Keterangan |
| :--- | :--- | :--- |
| **Sistem Operasi** | Ubuntu Server 22.04 LTS / 24.04 LTS (64-bit) | OS standar server UNPAR |
| **CPU** | 2 vCPU atau lebih | Untuk komputasi routing & geospasial |
| **RAM** | Minimal 4 GB (Disarankan 8 GB) | PostgreSQL pool + caching layer + Node.js |
| **Penyimpanan (Disk)** | Minimal 40 GB SSD / NVMe | Ruang untuk Docker images, logs, & backups |
| **Jaringan & IP** | 1 Alamat IP Publik Statis | Untuk binding domain DNS UNPAR |
| **Port Firewall** | Inbound: 22 (SSH), 80 (HTTP), 443 (HTTPS) | Port 5432 dan 3000 **DITUTUP** dari luar |

---

## 2. Persiapan Awal Server VPS

Login ke server VPS UNPAR melalui terminal SSH:
```bash
ssh username@ip-vps-unpar
# atau jika menggunakan key:
ssh -i ~/.ssh/id_rsa username@ip-vps-unpar
```

### 2.1 Update Paket Sistem & Konfigurasi Timezone
Pastikan zona waktu server menggunakan Waktu Indonesia Barat (WIB):
```bash
sudo apt update && sudo apt upgrade -y
sudo timedatectl set-timezone Asia/Jakarta
sudo apt install -y curl wget git ufw fail2ban htop unzip jq
```

### 2.2 Konfigurasi Firewall (UFW)
Amankan server dengan menutup seluruh port kecuali SSH, HTTP, dan HTTPS:
```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp comment 'SSH Access'
sudo ufw allow 80/tcp comment 'HTTP Nginx'
sudo ufw allow 443/tcp comment 'HTTPS SSL'
sudo ufw --force enable
sudo ufw status verbose
```

---

## 3. Instalasi Docker & Docker Compose

Gunakan repositori resmi Docker untuk mendapatkan versi Docker Engine dan Docker Compose v2 terbaru:

```bash
# 1. Hapus paket Docker lama jika ada
sudo apt remove -y docker docker-engine docker.io containerd runc

# 2. Tambahkan GPG key resmi Docker
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

# 3. Daftarkan repositori Docker
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

# 4. Install Docker Engine, CLI, dan Compose plugin
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# 5. Berikan hak akses user saat ini tanpa perlu sudo
sudo usermod -aG docker $USER
newgrp docker

# 6. Uji instalasi Docker
docker --version
docker compose version
```

---

## 4. Setup Kode Sumber & Struktur Folder

Direkomendasikan meletakkan aplikasi di direktori `/opt/mbg-bandung` atau home direktori:

```bash
# Buat direktori aplikasi
sudo mkdir -p /opt/mbg-bandung
sudo chown -R $USER:$USER /opt/mbg-bandung
cd /opt/mbg-bandung

# Clone repositori dari GitHub / GitLab UNPAR
git clone https://github.com/davinchr/ProyekDataScience.git .
# Checkout ke branch develop atau release production
git checkout develop
```

Pastikan struktur direktori penyimpanan persistent lokal telah siap:
```bash
mkdir -p server/storage/backups
mkdir -p server/uploads
chmod -R 775 server/storage server/uploads
```

---

## 5. Konfigurasi Environment Variables Production

Buat file `.env` di root direktori `/opt/mbg-bandung/.env` untuk Docker Compose:

```bash
cp .env.example .env
nano .env
```

### 5.1 Template `.env` (Root Level untuk Docker Compose)
```env
# ─── Domain & Network ─────────────────────────────────────────────────────────
DOMAIN=mbg.unpar.ac.id
WEB_PORT=80
SSL_PORT=443

# ─── PostgreSQL Database ──────────────────────────────────────────────────────
DB_NAME=mbg_bandung
DB_USER=mbg_admin
# SECURITY: Gunakan password acak kuat minimal 24 karakter!
DB_PASSWORD=GantiDenganPasswordDatabaseSangatKuat2026!

# ─── Autentikasi & Kunci Kriptografi (WAJIB DIISI & DIRAHASIAKAN) ───────────────
# Buat kunci acak dengan perintah: openssl rand -hex 32
JWT_SECRET=c8d5f309a6b1e7c4d28e01934a5f6e7d8c9b0a1e2f3a4b5c6d7e8f9a0b1c2d3e
JWT_REFRESH_SECRET=7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a
API_KEY_HMAC_SECRET=e1d2c3b4a5f60718293a4b5c6d7e8f90a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6

# ─── Keamanan CORS ────────────────────────────────────────────────────────────
ALLOWED_ORIGINS=https://mbg.unpar.ac.id,http://localhost:5173
```

### 5.2 Template `server/.env` (Backend Production Direct Config)
```bash
cp server/.env.example server/.env
nano server/.env
```
Isi konfigurasi `server/.env`:
```env
NODE_ENV=production
PORT=3000

# Konfigurasi Koneksi DB Internal Container
DB_HOST=db
DB_PORT=5432
DB_NAME=mbg_bandung
DB_USER=mbg_admin
DB_PASSWORD=GantiDenganPasswordDatabaseSangatKuat2026!

# Security Secrets (Samakan dengan root .env)
JWT_SECRET=c8d5f309a6b1e7c4d28e01934a5f6e7d8c9b0a1e2f3a4b5c6d7e8f9a0b1c2d3e
JWT_REFRESH_SECRET=7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a
API_KEY_HMAC_SECRET=e1d2c3b4a5f60718293a4b5c6d7e8f90a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6

# SSL Database (Internal Docker tidak butuh SSL enkripsi ganda)
DB_SSL_REJECT_UNAUTHORIZED=false

ALLOWED_ORIGINS=https://mbg.unpar.ac.id
UPLOAD_PATH=uploads/
```

> [!CAUTION]
> **PENTING**: Jangan pernah menggunakan nilai default `postgres123` atau `changepass123` pada server produksi. Generate secret menggunakan `openssl rand -hex 32`.

---

## 6. Build dan Menjalankan Kontainer

Jalankan proses kompilasi Docker image dan nyalakan seluruh service di background:

```bash
docker compose up -d --build
```

Periksa status container:
```bash
docker compose ps
```
Output yang diharapkan:
```
NAME           IMAGE                                    COMMAND                  SERVICE    STATUS
mbg_postgres   postgres:17                              "docker-entrypoint.s…"   db         Up (healthy)
mbg_backend    davinchr/proyekdatascience-backend:...   "sh -c 'node scripts…"   backend    Up
mbg_frontend   davinchr/proyekdatascience-frontend:...  "nginx -g 'daemon of…"   frontend   Up
mbg_certbot    certbot/certbot:latest                   "/bin/sh -c 'trap ex…"   certbot    Up
```

### 6.1 Memeriksa Log Startup
Pastikan migrasi database berjalan sukses saat startup backend:
```bash
docker compose logs -f backend
```
Indikator keberhasilan:
```
[Database] Menghubungkan ke PostgreSQL di db:5432 (Database: mbg_bandung)...
[Migrate] Menjalankan skrip migrasi database DDL...
[Migrate] Seluruh tabel DDL berhasil diverifikasi.
[Server] REST API berjalan di port 3000 (Mode: production)
```

---

## 7. Inisialisasi Data & Reset Akun Administrator

Saat pertama kali deployment, jalankan inisialisasi akun pengguna awal melalui container backend:

```bash
# Jalankan skrip seeding user admin & role
docker compose exec backend node -e "require('./src/services/AuthService').seedDevelopmentData().then(r => console.log('Seed Berhasil:', r));"

# Ganti password admin default dengan password aman UNPAR:
docker compose exec backend node -e "
const pool = require('./src/database/connection');
const { hash } = require('./src/lib/crypto/bcrypt');
(async () => {
  const pw = await hash('PasswordAdminBaruUNPAR2026!', 12);
  await pool.query('UPDATE users SET password = \$1, is_first_login = false WHERE username = \$2', [pw, 'admin']);
  console.log('Password akun admin berhasil diubah.');
  process.exit(0);
})();
"
```

---

## 8. Konfigurasi Domain & Sertifikat SSL HTTPS

### 8.1 Setup DNS Record
Arahkan domain/subdomain resmi kampus UNPAR ke IP Publik VPS:
- **Type**: `A`
- **Name**: `mbg` (atau `mbg.unpar.ac.id`)
- **Target**: `IP.V.P.S`
- **TTL**: `300` (atau otomatis)

### 8.2 Inisialisasi Sertifikat Let's Encrypt (Certbot)
Jalankan perintah penerbitan sertifikat SSL via container certbot:
```bash
docker compose run --rm certbot certonly \
  --webroot \
  --webroot-path=/var/www/certbot \
  --email admin-mbg@unpar.ac.id \
  --agree-tos \
  --no-eff-email \
  -d mbg.unpar.ac.id
```

Setelah sertifikat berhasil diterbitkan, file SSL akan otomatis berada di volume `certbot_conf` yang terpasang di Nginx. Restart Nginx untuk mengaktifkan HTTPS:
```bash
docker compose restart frontend
```

---

## 9. Verifikasi Pasca-Deployment (Smoke Testing)

Lakukan pengujian fungsional dasar dari luar server:

| No | Pengujian | Perintah / Uji | Ekspektasi Hasil |
| :--- | :--- | :--- | :--- |
| 1 | **HTTP Health Endpoint** | `curl -i http://localhost/health` | `HTTP 200 OK` `{"status":"ok"}` |
| 2 | **API Version (Protected)** | `curl -i http://localhost/api/version` | `HTTP 401 Unauthorized` (Sesuai hardening MEDIUM-03) |
| 3 | **Login Endpoint** | `curl -X POST http://localhost/api/auth/login -H "Content-Type: application/json" -d '{"username":"admin","password":"PasswordAdminBaruUNPAR2026!"}'` | `HTTP 200 OK` + kembalian token JWT |
| 4 | **Frontend SPA Access** | Buka `https://mbg.unpar.ac.id` di browser | Peta Leaflet/MapLibre tampil, data SPPG termuat |
| 5 | **Keamanan Docker User** | `docker compose exec backend whoami` | Menghasilkan `node` (Bukan `root`) |
| 6 | **Keamanan Nginx User** | `docker compose exec frontend whoami` | Menghasilkan `nginx` (Bukan `root`) |

---

## 10. Prosedur Pemeliharaan & Operasional Harian

### 10.1 Backup Database Terjadwal (Cron Job VPS)
Buat skrip backup otomatis harian di VPS host:
```bash
sudo nano /usr/local/bin/backup-mbg.sh
```
Isi skrip:
```bash
#!/bin/bash
BACKUP_DIR="/opt/mbg-bandung/server/storage/backups"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
FILENAME="mbg_backup_${TIMESTAMP}.sql.gz"

mkdir -p ${BACKUP_DIR}
docker compose -f /opt/mbg-bandung/docker-compose.yml exec -T db pg_dump -U mbg_admin -d mbg_bandung | gzip > "${BACKUP_DIR}/${FILENAME}"

# Hapus backup yang lebih lama dari 30 hari
find ${BACKUP_DIR} -name "mbg_backup_*.sql.gz" -mtime +30 -exec rm -f {} \;
echo "[$(date)] Backup basis data berhasil disimpan: ${FILENAME}"
```
Berikan izin eksekusi dan daftarkan ke crontab harian (pukul 02:00 WIB):
```bash
sudo chmod +x /usr/local/bin/backup-mbg.sh
(crontab -l 2>/dev/null; echo "0 2 * * * /usr/local/bin/backup-mbg.sh >> /var/log/mbg-backup.log 2>&1") | crontab -
```

### 10.2 Cara Update Kode Saat Rilis Baru
Jika terdapat pembaruan kode dari tim pengembang:
```bash
cd /opt/mbg-bandung
git pull origin develop
docker compose up -d --build
```

### 10.3 Pemantauan Resource & Troubleshooting
- **Cek konsumsi RAM/CPU container:**
  ```bash
  docker stats --no-stream
  ```
- **Melihat log error backend real-time:**
  ```bash
  docker compose logs -f --tail=100 backend
  ```
- **Restore Database dari file snapshot:**
  ```bash
  gunzip < /opt/mbg-bandung/server/storage/backups/mbg_backup_YYYYMMDD.sql.gz | \
    docker compose exec -T db psql -U mbg_admin -d mbg_bandung
  ```

---

## 11. Kontak & Dukungan Teknis

Bila terjadi kendala infrastruktur atau eskalasi keamanan selama proses deployment:
- **Tim Pengembang & Data Science UNPAR**: `6182301015@student.unpar.ac.id`
- **Unit Terkait**: Dinas Ketahanan Pangan dan Pertanian (DKPP) Kota Bandung & Universitas Katolik Parahyangan.

