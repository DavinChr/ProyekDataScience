/**
 * @file link-and-reset-kepala-sppg.js
 * @description Menautkan tabel `sppg.id_user` ke akun `users` (role Kepala SPPG)
 * berdasarkan kecocokan email (case-insensitive) dan memperbarui kata sandi
 * seluruh akun Kepala SPPG menjadi nilai yang diberikan lewat environment variable.
 *
 * Penggunaan:
 *   DEFAULT_KEPALA_PASSWORD="<password-baru>" node scripts/link-and-reset-kepala-sppg.js --confirm
 *   (Tambahkan --no-first-login jika tidak ingin memaksa ganti password saat login pertama.)
 */

require('dotenv').config();
const bcrypt = require('bcrypt');
const pool = require('../src/database/connection');

async function run() {
  if (!process.argv.includes('--confirm')) {
    console.error('PERINGATAN: Skrip ini akan memperbarui password seluruh akun Kepala SPPG dan menautkan sppg.id_user.');
    console.error('Jalankan dengan: DEFAULT_KEPALA_PASSWORD="<password-baru>" node scripts/link-and-reset-kepala-sppg.js --confirm');
    process.exit(1);
  }

  const rawPassword = process.env.DEFAULT_KEPALA_PASSWORD || '';
  const keepFirstLoginFalse = process.argv.includes('--no-first-login');

  if (!rawPassword || rawPassword.length < 8) {
    console.error('ERROR: Set environment variable DEFAULT_KEPALA_PASSWORD (minimal 8 karakter).');
    process.exit(1);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Cari role Kepala SPPG
    const roleRes = await client.query(
      "SELECT id_role FROM roles WHERE LOWER(TRIM(nama)) = 'kepala sppg' AND datedeleted IS NULL LIMIT 1"
    );
    if (!roleRes.rows.length) {
      throw new Error("Role 'Kepala SPPG' tidak ditemukan di tabel roles.");
    }
    const kepalaRoleId = roleRes.rows[0].id_role;

    // 2. Hash password dan update seluruh akun Kepala SPPG aktif
    const hashed = await bcrypt.hash(rawPassword, 12);
    const pwdRes = keepFirstLoginFalse
      ? await client.query(
          `UPDATE users
           SET password = $1, is_first_login = FALSE
           WHERE id_role = $2 AND datedeleted IS NULL`,
          [hashed, kepalaRoleId]
        )
      : await client.query(
          `UPDATE users
           SET password = $1, is_first_login = TRUE
           WHERE id_role = $2 AND datedeleted IS NULL`,
          [hashed, kepalaRoleId]
        );

    console.log(`[1/2] Password diperbarui untuk ${pwdRes.rowCount} akun Kepala SPPG.`);

    // 3. Tautkan sppg.id_user berdasarkan kecocokan email_kepala <-> users.email
    const linkRes = await client.query(
      `UPDATE sppg s
       SET id_user = u.id_user
       FROM users u
       WHERE u.id_role = $1
         AND u.datedeleted IS NULL
         AND s.datedeleted IS NULL
         AND s.id_user IS NULL
         AND s.email_kepala IS NOT NULL
         AND TRIM(s.email_kepala) <> ''
         AND LOWER(TRIM(s.email_kepala)) = LOWER(TRIM(u.email))`,
      [kepalaRoleId]
    );

    console.log(`[2/2] Berhasil menautkan ${linkRes.rowCount} SPPG ke akun Kepala SPPG.`);

    // 4. Ringkasan sisa SPPG yang belum tertaut
    const statsRes = await client.query(`
      SELECT
        COUNT(*) FILTER (WHERE id_user IS NOT NULL) AS linked,
        COUNT(*) FILTER (WHERE id_user IS NULL) AS unlinked,
        COUNT(*) FILTER (WHERE id_user IS NULL AND (email_kepala IS NULL OR TRIM(email_kepala) = '')) AS no_email,
        COUNT(*) AS total
      FROM sppg
      WHERE datedeleted IS NULL
    `);
    const s = statsRes.rows[0];
    console.log(`Status akhir SPPG: total=${s.total}, tertaut=${s.linked}, belum_tertaut=${s.unlinked} (tanpa_email=${s.no_email}).`);

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Gagal:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

run();
