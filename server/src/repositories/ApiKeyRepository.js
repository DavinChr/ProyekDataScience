// Repository untuk manajemen API Key pada tabel api_keys
// Hanya menyimpan hash SHA-256 — plaintext key tidak pernah masuk ke sini

const pool = require('../database/connection');

// Buat API Key baru (hash + prefix + metadata)
async function create({ userId, keyHash, keyPrefix, name }) {
  const result = await pool.query(
    `INSERT INTO api_keys (user_id, key_hash, key_prefix, name, status, created_at)
     VALUES ($1, $2, $3, $4, 'active', NOW())
     RETURNING id, key_prefix, name, status, created_at`,
    [userId, keyHash, keyPrefix, name || null]
  );
  return result.rows[0];
}

// Cari API Key berdasarkan hash (untuk autentikasi)
async function findByHash(keyHash) {
  const result = await pool.query(
    `SELECT id, user_id, key_prefix, name, status, created_at, revoked_at, last_used_at
     FROM api_keys
     WHERE key_hash = $1`,
    [keyHash]
  );
  return result.rows[0] || null;
}

// Daftar semua API Key milik satu user (tanpa hash)
async function findByUserId(userId) {
  const result = await pool.query(
    `SELECT id, key_prefix, name, status, created_at, revoked_at, last_used_at
     FROM api_keys
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId]
  );
  return result.rows;
}

// Revoke API Key (hanya boleh oleh owner)
async function revoke(id, userId) {
  const result = await pool.query(
    `UPDATE api_keys
     SET status = 'revoked', revoked_at = NOW()
     WHERE id = $1 AND user_id = $2 AND status = 'active'
     RETURNING id, key_prefix, name, status, revoked_at`,
    [id, userId]
  );
  return result.rows[0] || null;
}

// Update timestamp last_used_at setelah key berhasil divalidasi
async function updateLastUsed(id) {
  await pool.query(
    'UPDATE api_keys SET last_used_at = NOW() WHERE id = $1',
    [id]
  );
}

// Hapus key lama (saat regenerate — diganti key baru)
async function revokeById(id) {
  await pool.query(
    `UPDATE api_keys SET status = 'revoked', revoked_at = NOW() WHERE id = $1`,
    [id]
  );
}

// Cek apakah key dengan ID ini milik userId
async function findByIdAndUserId(id, userId) {
  const result = await pool.query(
    `SELECT id, key_prefix, name, status FROM api_keys WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return result.rows[0] || null;
}

module.exports = { create, findByHash, findByUserId, revoke, updateLastUsed, revokeById, findByIdAndUserId };
