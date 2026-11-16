-- Migration 016: Multi-Factor Authentication (TOTP / MFA)
-- Mendukung autentikasi berbasis RFC 6238 dengan enkripsi secret AES-256-GCM dan hashed recovery codes

-- 1. Tambah kolom konfigurasi MFA pada tabel users
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS mfa_secret_enc TEXT,
  ADD COLUMN IF NOT EXISTS mfa_enabled_at TIMESTAMPTZ;

-- 2. Tabel penyimpanan recovery codes sekali pakai (disimpan dalam bentuk hash SHA-256)
CREATE TABLE IF NOT EXISTS user_recovery_codes (
  id SERIAL PRIMARY KEY,
  id_user INTEGER NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
  code_hash VARCHAR(64) NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_recovery_user ON user_recovery_codes(id_user);

-- 3. Tabel pencatatan percobaan MFA untuk penangkal brute-force per akun
CREATE TABLE IF NOT EXISTS mfa_attempts (
  id SERIAL PRIMARY KEY,
  id_user INTEGER NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
  attempt_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  success BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_mfa_attempts_user ON mfa_attempts(id_user, attempt_at);
