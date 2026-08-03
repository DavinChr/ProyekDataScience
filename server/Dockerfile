# Base image Node.js Alpine (Ringan & Cepat)
FROM node:18-alpine

# Set working directory
WORKDIR /app

# Copy file dependency
COPY package*.json ./

# Install dependencies (hanya production)
RUN npm install --production

# Copy seluruh kode sumber backend
COPY . .

# Buat folder storage/uploads jika belum ada
RUN mkdir -p storage uploads

# Expose port backend (default 3000)
EXPOSE 3000

# Jalankan backend
CMD ["node", "server.js"]
