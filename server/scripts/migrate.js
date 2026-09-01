#!/usr/bin/env node
/**
 * @file migrate.js
 * @description Skrip runner migrasi skema basis data PostgreSQL terstruktur.
 * Membaca berkas `.sql` secara sekuensial dari direktori `storage/database/migration/`,
 * mengeksekusi migration query di dalam transaksi database (BEGIN-COMMIT/ROLLBACK),
 * serta mencatat riwayat eksekusi pada tabel `schema_migrations`.
 * @module ScriptsMigrate
 */

require('dotenv').config();
const { Pool } = require('pg');
const fs   = require('fs');
const path = require('path');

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

/** Direktori sumber file migrasi SQL */
const MIGRATIONS_DIR = path.join(__dirname, '..', 'storage', 'database', 'migration');

/**
 * Membuat tabel penampung riwayat migrasi (`schema_migrations`) jika belum ada.
 *
 * @async
 * @function ensureMigrationsTable
 * @param {import('pg').PoolClient} client - Klien koneksi PostgreSQL aktif.
 * @returns {Promise<void>}
 */
async function ensureMigrationsTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id          SERIAL PRIMARY KEY,
      filename    VARCHAR(255) UNIQUE NOT NULL,
      applied_at  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

/**
 * Mengambil daftar nama file migrasi yang sudah pernah diaplikasikan ke database.
 *
 * @async
 * @function getAppliedMigrations
 * @param {import('pg').PoolClient} client - Klien koneksi PostgreSQL aktif.
 * @returns {Promise<Set<string>>} Set berisi nama file yang telah selesai diaplikasikan.
 */
async function getAppliedMigrations(client) {
  const res = await client.query('SELECT filename FROM schema_migrations ORDER BY filename');
  return new Set(res.rows.map(r => r.filename));
}

/**
 * Membaca dan menyortir file migrasi lokal yang belum diaplikasikan ke basis data.
 *
 * @async
 * @function getPendingMigrationFiles
 * @param {Set<string>} applied - Set file yang sudah terdaftar di database.
 * @returns {Promise<string[]>} Array nama file migrasi pending yang terurut (misal 001_, 002_).
 */
async function getPendingMigrationFiles(applied) {
  const allFiles = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter(f => f.endsWith('.sql'))
    .sort();

  return allFiles.filter(f => !applied.has(f));
}

/**
 * Mengeksekusi satu file migrasi di dalam transaksi atomic.
 * Jika terjadi galat sintaks atau integritas data, transaksi akan otomatis dibatalkan (ROLLBACK).
 *
 * @async
 * @function applyMigration
 * @param {import('pg').PoolClient} client - Klien koneksi PostgreSQL aktif.
 * @param {string} filename - Nama file migrasi yang akan dieksekusi.
 * @returns {Promise<void>}
 * @throws {Error} Jika query SQL di dalam file gagal dijalankan.
 */
async function applyMigration(client, filename) {
  const filepath = path.join(MIGRATIONS_DIR, filename);
  const sql = fs.readFileSync(filepath, 'utf8');

  console.log(`Mengaplikasikan migrasi: ${filename}...`);
  await client.query('BEGIN');
  try {
    await client.query(sql);
    await client.query(
      'INSERT INTO schema_migrations (filename) VALUES ($1)',
      [filename]
    );
    await client.query('COMMIT');
    console.log(`Migrasi berhasil diterapkan: ${filename}`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(`Migrasi gagal: ${filename} (Perubahan di-rollback)`);
    throw err;
  }
}

/**
 * Fungsi utama orkestrasi migrasi skema basis data.
 *
 * @async
 * @function run
 * @returns {Promise<void>}
 */
async function run() {
  const client = await pool.connect();
  console.log('MBG Bandung — Database Migration Runner Dimulai');

  try {
    // 1. Inisialisasi skema awal (DDL.sql) jika tabel 'users' belum terbentuk sama sekali
    const tableCheck = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = 'users'
      );
    `);
    if (!tableCheck.rows[0].exists) {
      console.log('Tabel inti belum ditemukan. Memulai inisialisasi DDL awal...');
      const ddlPath = path.join(__dirname, '..', 'storage', 'database', 'schema', 'DDL.sql');
      if (fs.existsSync(ddlPath)) {
        const ddlSql = fs.readFileSync(ddlPath, 'utf8');
        await client.query(ddlSql);
        console.log('Skema DDL awal berhasil diinisialisasi.');
      } else {
        console.warn('Peringatan: File DDL.sql tidak ditemukan pada ' + ddlPath);
      }
    }

    // 2. Pastikan tabel tracking migrasi ada dan hitung selisih file pending
    await ensureMigrationsTable(client);
    const applied = await getAppliedMigrations(client);
    const pending = await getPendingMigrationFiles(applied);

    if (pending.length === 0) {
      console.log('Basis data sudah mutakhir (tidak ada migrasi pending).');
      return;
    }

    console.log(`Ditemukan ${pending.length} file migrasi pending:`);
    for (const filename of pending) {
      await applyMigration(client, filename);
    }

    console.log('Seluruh file migrasi berhasil diterapkan tanpa kesalahan.');
  } catch (err) {
    console.error('Proses migrasi terhenti:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

run();
