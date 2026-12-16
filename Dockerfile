# Stage 1: Build Frontend React menggunakan Node.js latest
FROM node:22-alpine AS build


WORKDIR /app

# Copy dependency definition
COPY package*.json ./

# Install dependensi (abaikan postinstall server karena backend terpisah)
RUN npm ci --ignore-scripts

# Copy seluruh source code frontend
COPY . .

# Build aplikasi React dengan Vite (output ada di /app/dist)
RUN npm run build

# Stage 2: Sajikan hasil build menggunakan Nginx Alpine (sangat ringan ~20MB)
FROM nginx:1.27-alpine

# Copy konfigurasi Nginx kustom
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy hasil build Vite ke direktori HTML Nginx dengan kepemilikan user nginx
COPY --from=build --chown=nginx:nginx /app/dist /usr/share/nginx/html

# Atur permission runtime dan cache agar unprivileged user 'nginx' dapat berjalan
RUN touch /var/run/nginx.pid && \
    chown -R nginx:nginx /var/run/nginx.pid /var/cache/nginx /var/log/nginx /etc/nginx/conf.d && \
    chmod -R 755 /usr/share/nginx/html

# Gunakan libcap agar unprivileged user 'nginx' dapat mengikat port 80
RUN apk add --no-cache libcap && setcap 'cap_net_bind_service=+ep' /usr/sbin/nginx

USER nginx

# Expose port HTTP 80
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:80/health >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]
