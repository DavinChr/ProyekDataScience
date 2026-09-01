/**
 * @file cors.js
 * @description Konfigurasi Cross-Origin Resource Sharing (CORS) untuk memfilter dan membatasi
 * domain mana saja yang diizinkan berinteraksi dengan API server.
 * @module ConfigCORS
 */

const cors = require('cors');
const { ALLOWED_ORIGINS, NODE_ENV } = require('./env');

/**
 * Opsi konfigurasi CORS.
 * Mengimplementasikan fungsi verifikasi origin dinamis, kredensial cookie/auth header,
 * metode HTTP yang diizinkan, dan daftar whitelist header.
 *
 * @type {import('cors').CorsOptions}
 */
const corsOptions = {
  /**
   * Fungsi validator origin request.
   *
   * @param {string|undefined} origin - Domain asal pengirim request (kosong jika non-browser).
   * @param {function(Error|null, boolean=): void} callback - Callback status validasi origin.
   * @returns {void}
   */
  origin: (origin, callback) => {
    // Mengizinkan request tanpa origin (seperti mobile app native, cURL, server-to-server, atau postman)
    if (!origin) {
      return callback(null, true);
    }
    
    // Pengecekan terhadap daftar domain yang eksplisit didaftarkan di environment variable
    if (ALLOWED_ORIGINS.includes(origin) || ALLOWED_ORIGINS.includes('*')) {
      return callback(null, true);
    }

    // Mengizinkan deployment domain Cloudflare Pages proyek (*.pages.dev)
    if (/^https:\/\/[a-zA-Z0-9-]+\.pages\.dev$/.test(origin)) {
      return callback(null, true);
    }

    // Khusus environment development: izinkan akses localhost, IP loopback, dan subnet privat LAN
    if (NODE_ENV === 'development') {
      // Validasi host localhost dan 127.0.0.1 dengan variasi port
      const isLocalHost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
      
      // Validasi rentang subnet IP privat RFC 1918 (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
      const isLocalIP = /^https?:\/\/(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/.test(origin);
      
      if (isLocalHost || isLocalIP) {
        return callback(null, true);
      }
    }

    // Jika origin tidak lolos verifikasi, tolak request secara aman tanpa melempar runtime Error
    return callback(null, false);
  },

  // Mengizinkan transmisi kredensial (Authorization headers, TLS client certificates, dan cookies)
  credentials: true,

  // Pembatasan metode HTTP yang sah untuk domain client
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],

  // Header yang diizinkan untuk dikirim oleh client, termasuk header tunnel utilitas
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Request-ID',
    'bypass-tunnel-reminder',
    'ngrok-skip-browser-warning'
  ]
};

module.exports = cors(corsOptions);
