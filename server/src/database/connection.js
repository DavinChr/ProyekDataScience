// config/db.js — PostgreSQL connection pool
require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME     || 'mbg_bandung',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  // Connection pooling untuk performa
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client', err);
});

// Test koneksi saat startup
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌  Gagal koneksi ke PostgreSQL:', err.message);
    console.error('    Pastikan PostgreSQL berjalan dan DB "mbg_bandung" sudah dibuat.');
  } else {
    console.log('✅  Koneksi PostgreSQL berhasil (mbg_bandung)');
    release();
  }
});

module.exports = pool;
