// Query basis data untuk fitur Multi-Factor Authentication (MFA / TOTP)
// Menyimpan secret terenkripsi, status aktivasi, recovery codes, dan pelacakan percobaan OTP

const pool = require('../database/connection');

// Menyimpan secret terenkripsi sementara sebelum dikonfirmasi oleh pengguna
async function saveMfaSecret(userId, encryptedSecret) {
  await pool.query(
    'UPDATE users SET mfa_secret_enc = $1, mfa_enabled = FALSE WHERE id_user = $2',
    [encryptedSecret, userId]
  );
}

// Mengaktifkan MFA setelah token uji coba pertama kali berhasil divalidasi
async function enableMfa(userId) {
  await pool.query(
    'UPDATE users SET mfa_enabled = TRUE, mfa_enabled_at = CURRENT_TIMESTAMP WHERE id_user = $1',
    [userId]
  );
}

// Menonaktifkan MFA dan menghapus seluruh data rahasianya
async function disableMfa(userId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'UPDATE users SET mfa_enabled = FALSE, mfa_secret_enc = NULL, mfa_enabled_at = NULL WHERE id_user = $1',
      [userId]
    );
    await client.query('DELETE FROM user_recovery_codes WHERE id_user = $1', [userId]);
    await client.query('DELETE FROM mfa_attempts WHERE id_user = $1', [userId]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Mengambil data status dan secret MFA pengguna
async function getUserMfaData(userId) {
  const result = await pool.query(
    `SELECT u.id_user, u.username, u.email, u.password, u.mfa_enabled, u.mfa_secret_enc, u.mfa_enabled_at,
            r.nama AS role_nama
     FROM users u
     LEFT JOIN roles r ON u.id_role = r.id_role
     WHERE u.id_user = $1 AND u.datedeleted IS NULL`,
    [userId]
  );
  return result.rows[0] || null;
}

// Menyimpan daftar kode pemulihan (disimpan dalam bentuk SHA-256 hash)
async function replaceRecoveryCodes(userId, hashedCodes) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM user_recovery_codes WHERE id_user = $1', [userId]);
    for (const hash of hashedCodes) {
      await client.query(
        'INSERT INTO user_recovery_codes (id_user, code_hash) VALUES ($1, $2)',
        [userId, hash]
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Mencari kode pemulihan yang masih valid dan belum digunakan
async function findValidRecoveryCode(userId, codeHash) {
  const result = await pool.query(
    'SELECT id FROM user_recovery_codes WHERE id_user = $1 AND code_hash = $2 AND used_at IS NULL LIMIT 1',
    [userId, codeHash]
  );
  return result.rows[0]?.id || null;
}

// Menandai satu kode pemulihan sebagai sudah terpakai
async function markRecoveryCodeUsed(codeId) {
  await pool.query(
    'UPDATE user_recovery_codes SET used_at = CURRENT_TIMESTAMP WHERE id = $1',
    [codeId]
  );
}

// Menghitung sisa kode pemulihan yang belum terpakai
async function countRemainingRecoveryCodes(userId) {
  const result = await pool.query(
    'SELECT COUNT(*)::int AS count FROM user_recovery_codes WHERE id_user = $1 AND used_at IS NULL',
    [userId]
  );
  return result.rows[0]?.count || 0;
}

// Mencatat log percobaan verifikasi MFA
async function recordAttempt(userId, success) {
  await pool.query(
    'INSERT INTO mfa_attempts (id_user, success) VALUES ($1, $2)',
    [userId, success]
  );
}

// Menghitung jumlah percobaan gagal dalam interval menit tertentu
async function countRecentFailedAttempts(userId, minutes = 15) {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS count 
     FROM mfa_attempts 
     WHERE id_user = $1 AND success = FALSE 
       AND attempt_at >= (CURRENT_TIMESTAMP - ($2 || ' minutes')::interval)`,
    [userId, minutes]
  );
  return result.rows[0]?.count || 0;
}

module.exports = {
  saveMfaSecret,
  enableMfa,
  disableMfa,
  getUserMfaData,
  replaceRecoveryCodes,
  findValidRecoveryCode,
  markRecoveryCodeUsed,
  countRemainingRecoveryCodes,
  recordAttempt,
  countRecentFailedAttempts,
};
