#!/bin/bash
# ==============================================================================
# Script Otomasi Pembuatan & Konfigurasi SSL Let's Encrypt (HTTPS)
# ==============================================================================

set -e

# Baca variabel dari file .env jika ada
if [ -f .env ]; then
    export $(cat .env | grep -v '#' | awk '/=/ {print $1}')
fi

DOMAIN=${1:-$DOMAIN_NAME}
EMAIL=${2:-$LETSENCRYPT_EMAIL}

if [ -z "$DOMAIN" ] || [ "$DOMAIN" = "localhost" ]; then
    echo "Penggunaan: ./init-ssl.sh <nama-domain-anda> <email-anda>"
    echo "Contoh:     ./init-ssl.sh mbg.bandungkota.go.id admin@bandungkota.go.id"
    exit 1
fi

echo "=================================================================="
echo "Memulai penerbitan sertifikat SSL Let's Encrypt untuk: $DOMAIN"
echo "=================================================================="

# 1. Pastikan container Docker sudah berjalan di port 80
echo "[1/4] Memeriksa container Nginx..."
docker compose up -d frontend

# 2. Terbitkan sertifikat SSL menggunakan certbot via Webroot ACME
echo "[2/4] Meminta sertifikat ke server Let's Encrypt..."
docker compose run --rm certbot certonly \
    --webroot \
    --webroot-path=/var/www/certbot \
    --email "$EMAIL" \
    --agree-tos \
    --no-eff-email \
    --force-renewal \
    -d "$DOMAIN"

# 3. Ganti konfigurasi Nginx menjadi HTTPS (nginx.ssl.conf) tanpa mengubah file sumber git
echo "[3/4] Mengaktifkan konfigurasi HTTPS Nginx..."
TMP_SSL_CONF=$(mktemp)
sed "s/\${DOMAIN_NAME}/$DOMAIN/g" nginx.ssl.conf > "$TMP_SSL_CONF"
docker cp "$TMP_SSL_CONF" mbg_frontend:/etc/nginx/conf.d/default.conf
rm -f "$TMP_SSL_CONF"

# 4. Reload Nginx agar SSL langsung aktif
echo "[4/4] Me-reload Nginx..."
docker exec mbg_frontend nginx -s reload

echo "=================================================================="
echo "SUKSES! Website Anda kini sudah aktif dengan HTTPS (SSL Let's Encrypt):"
echo "👉 https://$DOMAIN"
echo "=================================================================="
