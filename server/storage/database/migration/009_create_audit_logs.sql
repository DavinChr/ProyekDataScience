-- migration: 009_create_audit_logs.sql
-- Tabel untuk mencatat riwayat seluruh operasi mutasi data (Create/Update/Delete/Bulk)
-- Digunakan oleh Admin & Super Admin untuk monitoring transparansi sistem.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS audit_logs (
  id_audit      BIGSERIAL    PRIMARY KEY,
  id_user       INTEGER      REFERENCES users(id_user) ON DELETE SET NULL,
  username      TEXT,                            -- snapshot nama user pada saat aksi
  action        TEXT         NOT NULL,           -- 'CREATE'|'UPDATE'|'DELETE'|'BULK_DELETE'|'IMPORT'|'RESTORE'
  entity_type   TEXT         NOT NULL,           -- 'sppg'|'sasaran'|'koperasi'|'pasar'|'buruan_sae'|'backup'
  entity_id     INTEGER,                         -- Primary key dari entitas yang terdampak
  entity_name   TEXT,                            -- Snapshot nama entitas (untuk keterbacaan log)
  ip_address    TEXT,
  old_values    JSONB,                           -- Nilai sebelum diubah (NULL untuk CREATE)
  new_values    JSONB,                           -- Nilai setelah diubah (NULL untuk DELETE)
  note          TEXT,                            -- Catatan tambahan (misal: jumlah baris yang terdampak)
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Index untuk query umum: terbaru dulu, filter per user, filter per entitas, filter per action
CREATE INDEX IF NOT EXISTS idx_audit_logs_created    ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user       ON audit_logs(id_user);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity     ON audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action     ON audit_logs(action);
