// server/scripts/create-superadmin-users.js
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const pool = require('../src/database/connection');
const { hash } = require('../src/lib/crypto/bcrypt');

async function createUsers() {
  const usersToCreate = [
    { username: 'cleon', email: 'cleon@mbg.local' },
    { username: 'davin', email: 'davin@mbg.local' },
  ];
  const passwordPlain = 'changepass123';
  const hashedPassword = await hash(passwordPlain, 12);

  // Cari id_role untuk Super Admin
  const roleRes = await pool.query("SELECT id_role FROM roles WHERE nama = 'Super Admin' LIMIT 1");
  if (!roleRes.rows.length) {
    throw new Error("Role 'Super Admin' tidak ditemukan di database!");
  }
  const superAdminRoleId = roleRes.rows[0].id_role;

  for (const u of usersToCreate) {
    const existing = await pool.query('SELECT id_user FROM users WHERE username = $1', [u.username]);
    if (existing.rows.length > 0) {
      await pool.query(
        `UPDATE users
         SET password = $1,
             id_role = $2,
             email = $3,
             isactive = TRUE,
             is_first_login = FALSE,
             mfa_enabled = FALSE,
             mfa_secret_enc = NULL,
             mfa_enabled_at = NULL,
             datedeleted = NULL
         WHERE id_user = $4`,
        [hashedPassword, superAdminRoleId, u.email, existing.rows[0].id_user]
      );
      console.log(`User ${u.username} berhasil di-update sebagai Super Admin (MFA nonaktif).`);
    } else {
      await pool.query(
        `INSERT INTO users (username, email, password, id_role, isactive, is_first_login, mfa_enabled, mfa_secret_enc, mfa_enabled_at)
         VALUES ($1, $2, $3, $4, TRUE, FALSE, FALSE, NULL, NULL)`,
        [u.username, u.email, hashedPassword, superAdminRoleId]
      );
      console.log(`User ${u.username} berhasil dibuat sebagai Super Admin (MFA nonaktif).`);
    }
  }

  await pool.end();
}

createUsers().catch(err => {
  console.error('Error saat membuat akun:', err);
  process.exit(1);
});
