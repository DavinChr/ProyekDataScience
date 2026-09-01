/**
 * @file helmet.js
 * @description Konfigurasi middleware Helmet untuk menyetel header keamanan HTTP.
 * Membantu melindungi aplikasi dari serangan berbasis web seperti Clickjacking, Sniffing, dan XSS.
 * @module ConfigHelmet
 */

const helmet = require('helmet');

module.exports = helmet({
  // CSP dinonaktifkan di level backend agar tidak konflik dengan server development Vite/React
  contentSecurityPolicy: false,

  // Mengizinkan resource eksternal dimuat tanpa blokir isolasi silang
  crossOriginEmbedderPolicy: false,

  // Mengaktifkan filter XSS bawaan browser lama
  xssFilter: true,

  // Mencegah browser menebak MIME-type di luar header Content-Type yang dideklarasikan (mencegah MIME-sniffing)
  noSniff: true,

  // HTTP Strict Transport Security (HSTS): memaksa browser selalu menggunakan koneksi HTTPS selama 1 tahun
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },

  // Mencegah aplikasi dirender di dalam <iframe> atau <frame> untuk menangkal serangan Clickjacking
  frameguard: {
    action: 'deny'
  }
});
