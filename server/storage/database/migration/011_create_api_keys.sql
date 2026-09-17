-- Migration 011: Tabel API Keys untuk External Integration API
-- API Key plaintext tidak disimpan di DB — hanya SHA-256 hash dan prefix 8 karakter
-- Satu user dapat memiliki banyak API Key

CREATE TABLE IF NOT EXISTS api_keys (
    id           SERIAL PRIMARY KEY,
    user_id      INTEGER NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
    key_hash     VARCHAR(64) NOT NULL UNIQUE,    -- SHA-256 hex (64 chars)
    key_prefix   VARCHAR(12) NOT NULL,           -- "mbg_" + first 8 hex chars, untuk identifikasi di UI
    name         VARCHAR(100),                   -- label opsional dari user
    status       VARCHAR(10) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked_at   TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_api_keys_user_id  ON api_keys (user_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_key_hash ON api_keys (key_hash);
CREATE INDEX IF NOT EXISTS idx_api_keys_status   ON api_keys (status);
