require('dotenv').config();
const { Pool } = require('pg');
const bcrypt = require('bcrypt');

// Konfigurasi koneksi PostgreSQL
const poolConfig = process.env.DATABASE_URL ? {
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
} : {
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME     || 'mbg_bandung',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
};

const pool = new Pool(poolConfig);

// Mengeksekusi penambahan akun dummy
// Menggunakan klausul ON CONFLICT DO NOTHING agar skrip bersifat idempoten (aman dijalankan berulang kali)
async function run() {
  try {
    // Hashing password default menggunakan bcrypt dengan cost factor 12
    const hashed = await bcrypt.hash('changepass123', 12);
    
    // Menyisipkan user pengujian dengan role ID 2 (Editor / Staff) dan flag is_first_login aktif
    await pool.query(
      `INSERT INTO users (id_role, username, email, password, is_first_login) 
       VALUES (2, 'dummy1', 'dummy1@test.com', $1, true) 
       ON CONFLICT (username) DO NOTHING`, 
      [hashed]
    );

    console.log('Akun dummy berhasil dibuat atau sudah ada.');
  } catch (err) {
    console.error('Gagal menambahkan akun dummy:', err.message);
  } finally {
    await pool.end();
  }
}

run();
