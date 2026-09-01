/**
 * @file connection.js
 * @description Inisialisasi connection pool basis data PostgreSQL menggunakan pustaka 'pg'.
 * Mengelola lifecycle koneksi, pooling otomatis, dan fallback konfigurasi environment lokal/cloud.
 * @module DatabaseConnection
 */

require('dotenv').config();
const { Pool } = require('pg');

/**
 * Konfigurasi Connection Pool PostgreSQL.
 * Menggunakan DATABASE_URL jika didefinisikan (cocok untuk deployment cloud seperti Railway/Heroku/Supabase),
 * atau menggunakan parameter individu untuk development lokal.
 */
const poolConfig = process.env.DATABASE_URL ? {
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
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

/**
 * Listener error untuk menangkap exception yang terjadi pada client idle di dalam pool.
 * Mencegah aplikasi crash akibat koneksi jaringan yang terputus di sisi server DB.
 */
pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client:', err.message);
});

/**
 * Pengujian koneksi awal (startup probe) saat server booting.
 */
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
