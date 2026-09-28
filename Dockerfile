# Stage 1: Build Frontend React menggunakan Node.js latest
FROM node:latest AS build


WORKDIR /app

# Copy dependency definition
COPY package*.json ./

# Install dependensi (abaikan postinstall server karena backend terpisah)
RUN npm install --ignore-scripts

# Copy seluruh source code frontend
COPY . .

# Build aplikasi React dengan Vite (output ada di /app/dist)
RUN npm run build

# Stage 2: Sajikan hasil build menggunakan Nginx Alpine (sangat ringan ~20MB)
FROM nginx:latest

# Copy konfigurasi Nginx kustom
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy hasil build Vite ke direktori HTML Nginx
COPY --from=build /app/dist /usr/share/nginx/html

# Expose port HTTP 80
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
