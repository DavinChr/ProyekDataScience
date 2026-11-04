// Inisialisasi koneksi pool ke database PostgreSQL menggunakan library 'pg'
// Mengatur batas koneksi, timeout, dan fallback otomatis antara cloud URL atau server lokal

require('dotenv').config();
const { Pool } = require('pg');

// Konfigurasi pool: prioritaskan DATABASE_URL (untuk deployment cloud), atau gunakan konfigurasi lokal
const poolConfig = process.env.DATABASE_URL ? {
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_CA_CERT
    ? { rejectUnauthorized: true, ca: process.env.DB_CA_CERT }
    : (process.env.DB_SSL_REJECT_UNAUTHORIZED === 'false'
        ? { rejectUnauthorized: false }
        : { rejectUnauthorized: true }),
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
} : {
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME     || 'mbg_bandung',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
};

const pool = new Pool(poolConfig);

// Menangkap error mendadak pada koneksi yang sedang menganggur (idle) agar server tidak crash
pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client:', err.message);
});

// Pengecekan koneksi awal saat aplikasi pertama kali dijalankan
pool.connect((err, client, release) => {
  if (err) {
    console.error('Gagal koneksi ke PostgreSQL:', err.message);
    console.error('Pastikan PostgreSQL berjalan dan database mbg_bandung sudah dibuat.');
  } else {
    console.log('Koneksi PostgreSQL berhasil terhubung (mbg_bandung)');
    release();
  }
});

module.exports = pool;
