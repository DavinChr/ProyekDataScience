// Konfigurasi middleware Helmet untuk menyetel header keamanan HTTP

const helmet = require('helmet');
const { NODE_ENV } = require('./env');

module.exports = helmet({
  // Content Security Policy — melindungi dari XSS dan injeksi resource eksternal
  // Di development dimatikan agar kompatibel dengan Vite HMR
  contentSecurityPolicy: NODE_ENV === 'production' ? {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", "data:", "blob:", "https:", "https://*.tile.openstreetmap.org", "https://*.basemaps.cartocdn.com"],
      mediaSrc: ["'self'", "data:", "blob:", "https:"],
      connectSrc: ["'self'", "*", "https://*.tiles.mapbox.com", "https://api.mapbox.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
    }
  } : false,

  // Izinkan pemuatan aset eksternal tanpa isolasi silang
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },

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
