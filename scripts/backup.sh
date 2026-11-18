#!/bin/sh
# ==============================================================================
# Script Backup Otomatis Basis Data PostgreSQL MBG Bandung
# ==============================================================================
set -e

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_DIR="/backups"
BACKUP_FILE="$BACKUP_DIR/mbg_backup_$TIMESTAMP.sql.gz"

echo "[$TIMESTAMP] [BACKUP] Memulai proses pencadangan basis data '$DB_NAME'..."

mkdir -p "$BACKUP_DIR"

# Eksekusi pg_dump terkompresi gzip
export PGPASSWORD="$DB_PASSWORD"
pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" | gzip > "$BACKUP_FILE"

FILESIZE=$(du -h "$BACKUP_FILE" | cut -f1)
echo "[$TIMESTAMP] [BACKUP] Berhasil dicadangkan: $BACKUP_FILE (Ukuran: $FILESIZE)"

# Rotasi pembersihan berkas: hapus file cadangan lokal yang berusia lebih dari 30 hari
echo "[$TIMESTAMP] [ROTASI] Memeriksa dan membersihkan cadangan lama (> 30 hari)..."
find "$BACKUP_DIR" -type f -name "mbg_backup_*.sql.gz" -mtime +30 -delete

echo "[$TIMESTAMP] [BACKUP] Siklus pencadangan selesai dengan sukses."
