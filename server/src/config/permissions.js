// config/permissions.js — Role resolution helpers
// ─────────────────────────────────────────────────────────────────────────────
const pool = require('../database/connection');
const { ROLE_CACHE_TTL } = require('../constants/api');

// Simple in-memory role cache (TTL 60s)
const roleCache = new Map();

/**
 * Resolve user role from user ID.
 * Returns role string or null.
 * Uses in-memory TTL cache to avoid repeated DB hits per request.
 */
async function resolveUserRole(userId) {
  if (!userId) return null;

  const cached = roleCache.get(userId);
  if (cached && Date.now() - cached.timestamp < ROLE_CACHE_TTL) {
    return cached.role;
  }

  try {
    const result = await pool.query(
      `SELECT r.nama AS role_nama
       FROM users u
       LEFT JOIN roles r ON u.id_role = r.id_role
       WHERE u.id_user = $1 AND u.datedeleted IS NULL`,
      [parseInt(userId)]
    );
    const role = result.rows[0]?.role_nama || null;
    roleCache.set(userId, { role, timestamp: Date.now() });
    return role;
  } catch (err) {
    console.error('[RBAC] Failed to resolve role:', err.message);
    return null;
  }
}

/**
 * Resolve the SPPG ID(s) that a Kepala SPPG manages.
 * Returns array of id_sppg, or empty array if none.
 */
async function resolveKepalaOwnedSPPGIds(userId) {
  try {
    const result = await pool.query(
      `SELECT s.id_sppg FROM sppg s WHERE s.id_user = $1 AND s.datedeleted IS NULL`,
      [parseInt(userId)]
    );
    return result.rows.map(r => r.id_sppg);
  } catch (err) {
    console.error('[RBAC] Failed to resolve kepala SPPG ids:', err.message);
    return [];
  }
}

/** Invalidate role cache for a specific user (call after role change) */
function invalidateRoleCache(userId) {
  roleCache.delete(String(userId));
}

module.exports = { resolveUserRole, resolveKepalaOwnedSPPGIds, invalidateRoleCache };
