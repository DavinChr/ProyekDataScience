// Parsing dan validasi konfigurasi environment variable aplikasi

const path = require('path');
require('dotenv').config();

const SERVER_ROOT = path.resolve(__dirname, '../..');

/**
 * Resolusi direktori penyimpanan media upload secara otomatis:
 * 1. Jika UPLOAD_PATH berupa path absolut (mis. /data/uploads) → gunakan langsung.
 * 2. Jika berjalan di Railway dengan Railway Volume terpasang (RAILWAY_VOLUME_MOUNT_PATH) →
 *    otomatis arahkan ke volume persisten agar foto/video tidak hilang saat rebuild/redeploy
 *    meskipun UPLOAD_PATH masih bernilai relatif 'uploads/'.
 * 3. Selain itu (Docker / lokal) → resolve UPLOAD_PATH relatif terhadap root folder server.
 */
function resolveUploadBaseDir() {
  const rawUploadPath = (process.env.UPLOAD_PATH || '').trim();
  const railwayMount = (process.env.RAILWAY_VOLUME_MOUNT_PATH || '').trim();

  if (rawUploadPath && path.isAbsolute(rawUploadPath)) {
    return path.resolve(rawUploadPath);
  }

  if (railwayMount) {
    const normalizedMount = path.resolve(railwayMount);
    return path.basename(normalizedMount).toLowerCase() === 'uploads'
      ? normalizedMount
      : path.join(normalizedMount, 'uploads');
  }

  return path.resolve(SERVER_ROOT, rawUploadPath || 'uploads');
}

const RESOLVED_UPLOAD_DIR = resolveUploadBaseDir();

// Daftar environment variable rahasia yang wajib terdefinisi untuk token JWT dan enkripsi MFA
const REQUIRED_ENVS = ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'MFA_ENCRYPTION_KEY'];
const isProd = process.env.NODE_ENV === 'production';

const INSECURE_DEFAULTS = new Set([
  'fallback_secret',
  'fallback_refresh_secret',
  'fallback_mfa_encryption_key_32_bytes_hex',
]);

function isInsecureValue(env, val) {
  if (!val || INSECURE_DEFAULTS.has(val)) return true;
  if (env === 'MFA_ENCRYPTION_KEY') {
    return /^0+$/.test(val) || (val.length === 64 && val.startsWith('d418731a') && val.endsWith('84557154'));
  }
  return false;
}

REQUIRED_ENVS.forEach((env) => {
  const val = process.env[env];
  if (isInsecureValue(env, val)) {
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

  // Kunci enkripsi simetris AES-256-GCM untuk secret TOTP / MFA (32 bytes = 64 karakter hex; dev-only zero fallback)
  MFA_ENCRYPTION_KEY: process.env.MFA_ENCRYPTION_KEY || '0'.repeat(64),

  // Daftar domain frontend yang diizinkan melakukan request lintas domain (CORS)
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS 
    ? process.env.ALLOWED_ORIGINS.split(',').map(url => url.trim()) 
    : ['http://localhost:5173', 'http://localhost:3000', 'https://mbg-bandung.pages.dev', 'https://sigma-mbg.bandung.go.id'],

  // Direktori penyimpanan file media (mendukung Railway Persistent Volume via RAILWAY_VOLUME_MOUNT_PATH)
  UPLOAD_PATH: process.env.UPLOAD_PATH || 'uploads/',
  RAILWAY_VOLUME_MOUNT_PATH: (process.env.RAILWAY_VOLUME_MOUNT_PATH || '').trim() || null,
  RESOLVED_UPLOAD_DIR,
  resolveUploadBaseDir,

  // Konfigurasi koneksi database PostgreSQL
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_PORT: parseInt(process.env.DB_PORT || '5432'),
  DB_NAME: process.env.DB_NAME || 'mbg_bandung',
  DB_USER: process.env.DB_USER || 'postgres',
  DB_PASSWORD: process.env.DB_PASSWORD || 'postgres',
};
