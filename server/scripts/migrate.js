#!/usr/bin/env node
// scripts/migrate.js — Explicit database migration runner
// ─────────────────────────────────────────────────────────────────────────────
// Usage:
//   npm run migrate
//   node scripts/migrate.js
//
// This script MUST be run before starting the server when deploying for the
// first time or after adding new migration files.
// It is intentionally NOT imported by app.js or server.js.
//
// Migration files: server/storage/database/migration/*.sql
// Applied migrations tracked in: schema_migrations table (auto-created)
// ─────────────────────────────────────────────────────────────────────────────

require('dotenv').config();
const { Pool } = require('pg');
const fs   = require('fs');
const path = require('path');

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME     || 'mbg_bandung',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
});

const MIGRATIONS_DIR = path.join(__dirname, '..', 'storage', 'database', 'migration');

async function ensureMigrationsTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id          SERIAL PRIMARY KEY,
      filename    VARCHAR(255) UNIQUE NOT NULL,
      applied_at  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function getAppliedMigrations(client) {
  const res = await client.query('SELECT filename FROM schema_migrations ORDER BY filename');
  return new Set(res.rows.map(r => r.filename));
}

async function getPendingMigrationFiles(applied) {
  const allFiles = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter(f => f.endsWith('.sql'))
    .sort();                          // filename order: 001_, 002_, ...

  return allFiles.filter(f => !applied.has(f));
}

async function applyMigration(client, filename) {
  const filepath = path.join(MIGRATIONS_DIR, filename);
  const sql = fs.readFileSync(filepath, 'utf8');

  console.log(`  ↳ Applying ${filename}...`);
  await client.query('BEGIN');
  try {
    await client.query(sql);
    await client.query(
      'INSERT INTO schema_migrations (filename) VALUES ($1)',
      [filename]
    );
    await client.query('COMMIT');
    console.log(`  ✅ ${filename} applied.`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(`  ❌ ${filename} FAILED — rolled back.`);
    throw err;
  }
}

async function run() {
  const client = await pool.connect();
  console.log('\n🔄  MBG Bandung — Database Migration Runner');
  console.log('─'.repeat(50));

  try {
    await ensureMigrationsTable(client);
    const applied = await getAppliedMigrations(client);
    const pending = await getPendingMigrationFiles(applied);

    if (pending.length === 0) {
      console.log('✅  Database is up to date — no pending migrations.\n');
      return;
    }

    console.log(`📋  ${pending.length} pending migration(s) found:\n`);
    for (const filename of pending) {
      await applyMigration(client, filename);
    }

    console.log('\n✅  All migrations applied successfully.\n');
  } catch (err) {
    console.error('\n❌  Migration failed:', err.message);
    console.error('    Fix the error and re-run `npm run migrate`.\n');
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

run();
