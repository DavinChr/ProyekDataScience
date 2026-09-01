// Konfigurasi middleware Helmet untuk menyetel header keamanan HTTP

const helmet = require('helmet');

module.exports = helmet({
  // Nonaktifkan CSP di backend agar kompatibel dengan server development Vite/React
  contentSecurityPolicy: false,

  // Izinkan pemuatan aset eksternal tanpa isolasi silang
  crossOriginEmbedderPolicy: false,

  // Aktifkan filter proteksi XSS pada browser lama
  xssFilter: true,

  // Cegah MIME-sniffing oleh browser
  noSniff: true,

  // Paksa koneksi HTTPS selama 1 tahun (HSTS)
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },

  // Cegah clickjacking dengan melarang rendering aplikasi di dalam iframe
  frameguard: {
    action: 'deny'
  }
});
