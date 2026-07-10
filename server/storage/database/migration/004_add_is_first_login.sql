-- Migration: Add is_first_login to users
-- ==========================================

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS is_first_login BOOLEAN DEFAULT TRUE;
