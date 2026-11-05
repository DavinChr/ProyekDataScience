// server/scripts/bootstrap-admin.js
// Inisialisasi akun Super Admin pertama untuk production secara aman.
// Tidak menimpa akun yang sudah ada, menghasilkan password acak sekali pakai,
// dan mewajibkan pergantian password saat pertama kali login (is_first_login = true).

require('dotenv').config();
const crypto = require('crypto');
const pool = require('../src/database/connection');
const { hash } = require('../src/lib/crypto/bcrypt');

async function run() {
  const client = await pool.connect();
  console.log('=== MBG Bandung — Production Admin Bootstrap ===');

  try {
    await client.query('BEGIN');

    // 1. Pastikan role Super Admin & Admin tersedia
    let roleRes = await client.query("SELECT id_role FROM roles WHERE nama = 'Super Admin' LIMIT 1");
    let roleId;
    if (roleRes.rows.length > 0) {
      roleId = roleRes.rows[0].id_role;
    } else {
      const insRole = await client.query("INSERT INTO roles (nama) VALUES ('Super Admin') RETURNING id_role");
      roleId = insRole.rows[0].id_role;
    }

    // Pastikan juga role Admin ada
    const adminRoleRes = await client.query("SELECT id_role FROM roles WHERE nama = 'Admin' LIMIT 1");
    if (adminRoleRes.rows.length === 0) {
      await client.query("INSERT INTO roles (nama) VALUES ('Admin')");
    }

    // 2. Periksa apakah akun admin/superadmin sudah ada
    const existing = await client.query(
      "SELECT id_user, username FROM users WHERE (id_role = $1 OR username IN ('superadmin', 'admin')) AND datedeleted IS NULL LIMIT 1",
      [roleId]
    );

    if (existing.rows.length > 0) {
      console.log(`[INFO] Akun administrator (${existing.rows[0].username}) sudah terdaftar di database.`);
      console.log('[INFO] Bootstrap dilewati untuk menjaga integritas kredensial yang ada.');
      await client.query('ROLLBACK');
      return;
    }

    // 3. Tentukan password awal (dari env atau acak 16 byte)
    const initialPassword = process.env.ADMIN_INITIAL_PASSWORD || crypto.randomBytes(16).toString('hex');
    const adminUsername = process.env.ADMIN_INITIAL_USERNAME || 'superadmin';
    const adminEmail = process.env.ADMIN_INITIAL_EMAIL || 'admin@mbg-bandung.go.id';

    const hashedPw = await hash(initialPassword, 12);

    await client.query(
      `INSERT INTO users (id_role, username, email, password, isactive, is_first_login)
       VALUES ($1, $2, $3, $4, TRUE, TRUE)`,
      [roleId, adminUsername, adminEmail, hashedPw]
    );

    await client.query('COMMIT');

    console.log('----------------------------------------------------');
    console.log('✅ Akun Super Admin berhasil dibuat!');
    console.log(`   Username : ${adminUsername}`);
    console.log(`   Email    : ${adminEmail}`);
    console.log(`   Password : ${initialPassword}`);
    console.log('----------------------------------------------------');
    console.log('⚠️  SIMPAN PASSWORD INI SEKARANG.');
    console.log('⚠️  Pengguna diwajibkan mengganti password saat login pertama kali.');
    console.log('----------------------------------------------------');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[ERROR] Gagal bootstrap akun admin:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

run();

