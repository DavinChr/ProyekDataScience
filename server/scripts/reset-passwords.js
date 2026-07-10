#!/usr/bin/env node
// scripts/reset-passwords.js
// ─────────────────────────────────────────────────────────────────────────────
// Usage:
//   npm run reset-passwords
//
// Mereset password dummy accounts menjadi "changepass123" (bcrypt).
// Mengatur is_first_login = true untuk dummy, dan false untuk admin.
// ─────────────────────────────────────────────────────────────────────────────

require('dotenv').config();
const { Pool } = require('pg');
const bcrypt = require('bcrypt');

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

async function run() {
  const client = await pool.connect();
  console.log('\n🔄  MBG Bandung — Password Reset Script');
  console.log('─'.repeat(50));

  try {
    const rawPassword = 'changepass123';
    console.log(`⏳ Generating bcrypt hash for "${rawPassword}"...`);
    const hashedPassword = await bcrypt.hash(rawPassword, 12);
    
    await client.query('BEGIN');

    // Ambil semua user
    const res = await client.query('SELECT id_user, username, id_role FROM users');
    const users = res.rows;
    console.log(`📋 Found ${users.length} users in database.`);

    let resetCount = 0;
    
    for (const user of users) {
      // Asumsi role admin memiliki id_role = 1 atau username mengandung 'admin'
      const isDummy = ['admin', 'superadmin', 'kepala', 'editor', 'guest'].includes(user.username.toLowerCase());
      const isFirstLogin = !isAdmin && !isDummy;

      await client.query(
        'UPDATE users SET password = $1, is_first_login = $2 WHERE id_user = $3',
        [hashedPassword, isFirstLogin, user.id_user]
      );
      
      resetCount++;
      console.log(`  ↳ User ${user.username} (Admin: ${isAdmin}) -> is_first_login: ${isFirstLogin}`);
    }

    await client.query('COMMIT');
    console.log(`\n✅  Successfully reset passwords for ${resetCount} users.\n`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('\n❌  Reset failed:', err.message);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
