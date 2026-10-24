// Konfigurasi Cross-Origin Resource Sharing (CORS)
// Membatasi dan memfilter domain mana saja yang boleh mengakses API backend

const cors = require('cors');
const { ALLOWED_ORIGINS, NODE_ENV } = require('./env');

const corsOptions = {
  // Fungsi validasi origin pengirim request
  origin: (origin, callback) => {
    // Mengizinkan request tanpa origin (seperti mobile app, cURL, server-to-server, Postman)
    if (!origin) {
      return callback(null, true);
    }
    
    // Cek daftar origin yang eksplisit diizinkan pada file environment atau wildcard
    if (ALLOWED_ORIGINS.includes(origin) || ALLOWED_ORIGINS.includes('*')) {
      return callback(null, true);
    }

    // Mengizinkan deployment domain Cloudflare Pages khusus proyek mbg-bandung (production & preview branches)
    if (/^https:\/\/([a-zA-Z0-9-]+\.)?mbg-bandung([a-zA-Z0-9-]*)\.pages\.dev$/.test(origin)) {
      return callback(null, true);
    }

    // Khusus mode development: izinkan akses localhost, loopback IP, dan LAN IP lokal (192.168.x.x, 10.x.x.x, 172.x.x.x)
    if (NODE_ENV === 'development') {
      const isLocalHost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
      const isLocalIP = /^https?:\/\/(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/.test(origin);
      
      if (isLocalHost || isLocalIP) {
        return callback(null, true);
      }
    }

    // Tolak origin yang tidak terdaftar secara aman tanpa melempar runtime exception
    return callback(null, false);
  },

  // Mengizinkan transmisi cookie dan header autentikasi
  credentials: true,

  // Metode HTTP yang diizinkan
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],

  // Header request yang diizinkan, termasuk header bypass tunnel (ngrok / localtunnel)
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Request-ID',
    'X-API-Key',
    'bypass-tunnel-reminder',
    'ngrok-skip-browser-warning'
  ]
};

module.exports = cors(corsOptions);
