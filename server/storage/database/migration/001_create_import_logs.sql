-- ============================================================
-- Migration 001: Create import_logs audit table
-- Run via: npm run migrate
-- ============================================================
CREATE TABLE IF NOT EXISTS import_logs (
    id_log         SERIAL PRIMARY KEY,
    id_user        INTEGER REFERENCES users(id_user) ON DELETE SET NULL,
    filename       VARCHAR(255) NOT NULL,
    -- 'sppg' | 'sekolah' | 'pasar' | 'buruan_sae' | 'unknown'
    entity_type    VARCHAR(50)  NOT NULL,
    -- Version string from the Metadata sheet (e.g. '1.0')
    template_ver   VARCHAR(20),
    rows_inserted  INTEGER      DEFAULT 0,
    rows_updated   INTEGER      DEFAULT 0,
    rows_skipped   INTEGER      DEFAULT 0,
    rows_errored   INTEGER      DEFAULT 0,
    -- 'success' | 'partial' | 'failed' | 'warning'
    status         VARCHAR(20)  NOT NULL,
    error_detail   TEXT,
    duration_ms    INTEGER,
    file_size      INTEGER,
    ip_address     VARCHAR(45),
    created_at     TIMESTAMPTZ  DEFAULT CURRENT_TIMESTAMP
);
