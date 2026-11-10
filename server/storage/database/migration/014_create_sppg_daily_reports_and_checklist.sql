-- ============================================================
-- Migration 014: SPPG Daily Reports & Operational Checklist (BGN)
--   - sppg_daily_reports: Pencatatan menu harian, porsi, foto, dan video SPPG
--   - sppg_operational_checklist: Form 14 Indikator Kelayakan Operasional BGN
-- Run via: npm run migrate
-- ============================================================

-- 1. Tabel Laporan Menu Harian SPPG
CREATE TABLE IF NOT EXISTS sppg_daily_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sppg_id INTEGER NOT NULL REFERENCES sppg(id_sppg) ON DELETE CASCADE,
    date DATE NOT NULL,
    menu_name VARCHAR(255) NOT NULL,
    menu_description TEXT,
    portions_sent INTEGER NOT NULL DEFAULT 0,
    photo_url TEXT,
    video_url TEXT,
    distribution_time TIME,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,

    -- Mencegah duplikasi: 1 SPPG hanya memiliki 1 laporan menu per hari
    CONSTRAINT uq_sppg_daily_date UNIQUE (sppg_id, date)
);

CREATE INDEX IF NOT EXISTS idx_sppg_daily_date ON sppg_daily_reports(date);
CREATE INDEX IF NOT EXISTS idx_sppg_daily_sppg ON sppg_daily_reports(sppg_id);

-- 2. Tabel Checklist Kelayakan Operasional SPPG (BGN 14 Indikator)
CREATE TABLE IF NOT EXISTS sppg_operational_checklist (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sppg_id INTEGER NOT NULL UNIQUE REFERENCES sppg(id_sppg) ON DELETE CASCADE,
    total_score NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    fulfilled_count INTEGER NOT NULL DEFAULT 0,
    total_indicators INTEGER NOT NULL DEFAULT 14,
    recommendation VARCHAR(50) NOT NULL DEFAULT 'Belum Dinilai',
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    verified_by VARCHAR(150),
    verified_at DATE,
    checklist_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sppg_checklist_sppg ON sppg_operational_checklist(sppg_id);
CREATE INDEX IF NOT EXISTS idx_sppg_checklist_verified ON sppg_operational_checklist(is_verified);

