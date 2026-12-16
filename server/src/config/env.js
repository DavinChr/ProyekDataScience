// Parsing dan validasi konfigurasi environment variable aplikasi

require('dotenv').config();

// Daftar environment variable rahasia yang wajib terdefinisi untuk token JWT dan enkripsi MFA
const REQUIRED_ENVS = ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'MFA_ENCRYPTION_KEY'];
const isProd = process.env.NODE_ENV === 'production';

const INSECURE_DEFAULTS = new Set([
  'fallback_secret',
  'fallback_refresh_secret',
  'fallback_mfa_encryption_key_32_bytes_hex',
  'd418731afb1c6844a3c7db7a6b112107b6ccf98530958885f3ded5fd84557154',
]);

REQUIRED_ENVS.forEach((env) => {
  const val = process.env[env];
  if (!val || INSECURE_DEFAULTS.has(val)) {
    if (isProd) {
      throw new Error(`[FATAL SECURITY] Environment variable ${env} wajib diisi dengan nilai yang kuat dan aman di mode production!`);
    } else {
      console.warn(`WARNING: Environment variable ${env} tidak ditemukan atau memakai fallback default. Tidak aman untuk produksi.`);
    }
  }
});

module.exports = {
  // Port HTTP server
  PORT: process.env.PORT || 5000,

  // Runtime environment (development / production / test)
  NODE_ENV: process.env.NODE_ENV || 'development',

  // Kunci rahasia dan masa berlaku token JWT
  JWT_SECRET: process.env.JWT_SECRET || 'fallback_secret',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'fallback_refresh_secret',
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',

  // Kunci enkripsi simetris AES-256-GCM untuk secret TOTP / MFA (32 bytes = 64 karakter hex)
  MFA_ENCRYPTION_KEY: process.env.MFA_ENCRYPTION_KEY || 'd418731afb1c6844a3c7db7a6b112107b6ccf98530958885f3ded5fd84557154',

  // Daftar domain frontend yang diizinkan melakukan request lintas domain (CORS)
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS 
    ? process.env.ALLOWED_ORIGINS.split(',').map(url => url.trim()) 
    : ['http://localhost:5173', 'http://localhost:3000', 'https://mbg-bandung.pages.dev', 'https://sigma-mbg.bandung.go.id'],

  // Direktori penyimpanan file sementara
  UPLOAD_PATH: process.env.UPLOAD_PATH || 'uploads/',

  // Konfigurasi koneksi database PostgreSQL
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_PORT: parseInt(process.env.DB_PORT || '5432'),
  DB_NAME: process.env.DB_NAME || 'mbg_bandung',
  DB_USER: process.env.DB_USER || 'postgres',
  DB_PASSWORD: process.env.DB_PASSWORD || 'postgres',
};
