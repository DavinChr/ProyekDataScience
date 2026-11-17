# Base image Node.js LTS Alpine (Minimal, Ringan & Aman)
FROM node:22-alpine

# Set working directory
WORKDIR /app

# Copy file dependency
COPY package*.json ./

# Install dependensi produksi saja
RUN npm ci --omit=dev

# Copy seluruh kode sumber backend
COPY . .

# Hardening izin file:
# 1. Folder storage dan uploads dibuat jika belum ada
# 2. File aplikasi dimiliki root:node dengan izin read-only (550/750) untuk mencegah code injection/tampering
# 3. Hanya folder uploads dan storage yang writable oleh user node
RUN mkdir -p storage uploads && \
    chown -R root:node /app && \
    chmod -R 750 /app && \
    chown -R node:node /app/storage /app/uploads && \
    chmod -R 770 /app/storage /app/uploads

# Jalankan container menggunakan user non-root 'node'
USER node

# Expose port backend (default 3000)
EXPOSE 3000

# Jalankan migrasi database otomatis lalu jalankan server
CMD ["sh", "-c", "node scripts/migrate.js && node server.js"]
