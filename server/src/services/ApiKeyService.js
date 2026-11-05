const AuthRepo = require('../repositories/AuthRepository');
// Service untuk generate, validasi, revoke, dan regenerate API Key
// Menggunakan crypto.randomBytes untuk keamanan kriptografis
// Plaintext key hanya dikembalikan sekali saat generate/regenerate — tidak disimpan di server

const crypto = require('crypto');
const { hmacSha256 } = require('../lib/crypto/hash');
const ApiKeyRepo = require('../repositories/ApiKeyRepository');

const KEY_PREFIX_LABEL = 'mbg_';

// Generate cryptographically secure API Key
// Format: mbg_<64 hex chars> (total 68 chars)
function generateRawKey() {
  return KEY_PREFIX_LABEL + crypto.randomBytes(32).toString('hex');
}

// Ekstrak prefix untuk display di UI (mbg_ + 8 char pertama hex)
function extractPrefix(rawKey) {
  return rawKey.substring(0, KEY_PREFIX_LABEL.length + 8);
}

// Buat API Key baru untuk user
// Returns: { key (plaintext — hanya sekali), metadata }
async function createKey(userId, name) {
  const rawKey = generateRawKey();
  const keyHash = hmacSha256(rawKey);
  const keyPrefix = extractPrefix(rawKey);

  const record = await ApiKeyRepo.create({ userId, keyHash, keyPrefix, name });
  return { key: rawKey, ...record };
}

// Validasi API Key dari header X-API-Key
// Returns: { valid: true, key } jika valid, { valid: false, reason } jika gagal
async function validateKey(rawKey) {
  if (!rawKey || typeof rawKey !== 'string') {
    return { valid: false, reason: 'INVALID_FORMAT' };
  }

  const keyHash = hmacSha256(rawKey);
  const record = await ApiKeyRepo.findByHash(keyHash);

  if (!record) {
    return { valid: false, reason: 'NOT_FOUND' };
  }
  if (record.status !== 'active') {
    return { valid: false, reason: 'REVOKED' };
  }

  // Validasi keaktifan akun pemilik API key
  const owner = await AuthRepo.findUserById(record.user_id);
  if (!owner || !owner.isactive) {
    return { valid: false, reason: 'USER_INACTIVE' };
  }

  // Update last_used_at tanpa blocking response
  ApiKeyRepo.updateLastUsed(record.id).catch(() => {});

  return { valid: true, key: record };
}

// Daftar API Key milik user (metadata saja — tanpa plaintext, tanpa hash)
async function listKeys(userId) {
  return ApiKeyRepo.findByUserId(userId);
}

// Revoke API Key berdasarkan ID (dengan ownership check)
async function revokeKey(id, userId) {
  const revoked = await ApiKeyRepo.revoke(id, userId);
  if (!revoked) return null;
  return revoked;
}

// Regenerate: revoke key lama → buat key baru
// Returns: { key (plaintext baru — hanya sekali), metadata } atau null jika tidak ditemukan
async function regenerateKey(id, userId) {
  // Validasi ownership
  const existing = await ApiKeyRepo.findByIdAndUserId(id, userId);
  if (!existing) return null;

  // Revoke key lama
  await ApiKeyRepo.revokeById(id);

  // Buat key baru dengan nama yang sama
  return createKey(userId, existing.name);
}

module.exports = { createKey, validateKey, listKeys, revokeKey, regenerateKey };
