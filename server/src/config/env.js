/**
 * @file env.js
 * @description Modul parsing dan validasi konfigurasi environment variable aplikasi.
 * Memastikan nilai rahasia (secrets), koneksi database, dan daftar origin CORS terdefinisi dengan aman.
 * @module ConfigEnv
 */

require('dotenv').config();

/**
 * Daftar environment variable wajib yang harus terdefinisi untuk keamanan kriptografi token JWT.
 * @type {string[]}
 */
const REQUIRED_ENVS = ['JWT_SECRET', 'JWT_REFRESH_SECRET'];

// Validasi keberadaan variable rahasia; memberikan peringatan jika sistem berjalan dengan fallback yang tidak aman
REQUIRED_ENVS.forEach((env) => {
  if (!process.env[env]) {
    console.warn(`WARNING: Environment variable ${env} is missing. Using default fallback (NOT SAFE FOR PRODUCTION).`);
  }
});

module.exports = {
  /** Port HTTP server */
  PORT: process.env.PORT || 5000,

  /** Runtime environment (development, production, test) */
  NODE_ENV: process.env.NODE_ENV || 'development',

  /** Secret key untuk penandatanganan access token JWT */
  JWT_SECRET: process.env.JWT_SECRET || 'fallback_secret',

  /** Secret key untuk penandatanganan refresh token JWT */
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'fallback_refresh_secret',

  /** Daftar whitelist origin yang diizinkan untuk request lintas domain (CORS) */
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS 
    ? process.env.ALLOWED_ORIGINS.split(',').map(url => url.trim()) 
    : ['http://localhost:5173', 'http://localhost:3000', 'https://mbg-bandung.pages.dev'],

  /** Direktori penyimpanan file upload sementara */
  UPLOAD_PATH: process.env.UPLOAD_PATH || 'uploads/',

  /** Konfigurasi koneksi basis data PostgreSQL */
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_PORT: parseInt(process.env.DB_PORT || '5432'),
  DB_NAME: process.env.DB_NAME || 'mbg_bandung',
  DB_USER: process.env.DB_USER || 'postgres',
  DB_PASSWORD: process.env.DB_PASSWORD || 'postgres',
};
