# Base image Node.js latest (Standar Debian / Ubuntu-compatible)
FROM node:latest


# Set working directory
WORKDIR /app

# Copy file dependency
COPY package*.json ./

# Install dependencies (production)
RUN npm install --production

# Copy seluruh kode sumber backend
COPY . .

# Buat folder storage/uploads jika belum ada dan atur kepemilikan ke user node
RUN mkdir -p storage uploads && chown -R node:node /app

# Jalankan container menggunakan user non-root 'node'
USER node

# Expose port backend (default 3000)
EXPOSE 3000

# Jalankan migrasi database otomatis lalu jalankan server
CMD ["sh", "-c", "node scripts/migrate.js && node server.js"]

