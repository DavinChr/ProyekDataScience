// Parsing dan validasi konfigurasi environment variable aplikasi

require('dotenv').config();

// Daftar environment variable rahasia yang wajib terdefinisi untuk token JWT
const REQUIRED_ENVS = ['JWT_SECRET', 'JWT_REFRESH_SECRET'];

REQUIRED_ENVS.forEach((env) => {
  if (!process.env[env]) {
    console.warn(`WARNING: Environment variable ${env} tidak ditemukan. Menggunakan nilai fallback default (tidak aman untuk produksi).`);
  }
});

module.exports = {
  // Port HTTP server
  PORT: process.env.PORT || 5000,

  // Runtime environment (development / production / test)
  NODE_ENV: process.env.NODE_ENV || 'development',

  // Kunci rahasia untuk tanda tangan access token JWT
  JWT_SECRET: process.env.JWT_SECRET || 'fallback_secret',

  // Kunci rahasia untuk tanda tangan refresh token JWT
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'fallback_refresh_secret',

  // Daftar domain frontend yang diizinkan melakukan request lintas domain (CORS)
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS 
    ? process.env.ALLOWED_ORIGINS.split(',').map(url => url.trim()) 
    : ['http://localhost:5173', 'http://localhost:3000', 'https://mbg-bandung.pages.dev'],

  // Direktori penyimpanan file sementara
  UPLOAD_PATH: process.env.UPLOAD_PATH || 'uploads/',

  // Konfigurasi koneksi database PostgreSQL
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_PORT: parseInt(process.env.DB_PORT || '5432'),
  DB_NAME: process.env.DB_NAME || 'mbg_bandung',
  DB_USER: process.env.DB_USER || 'postgres',
  DB_PASSWORD: process.env.DB_PASSWORD || 'postgres',
};
