// Modul resolver hak akses dan peran (RBAC) pengguna
// Dilengkapi cache in-memory berbasis TTL untuk mengoptimalkan performa query database

const pool = require('../database/connection');
const { ROLE_CACHE_TTL } = require('../constants/api');

// In-memory cache: Map<userId, { role, timestamp }>
const roleCache = new Map();

// Mengambil nama role pengguna berdasarkan ID User
async function resolveUserRole(userId) {
  if (!userId) return null;

  // Cek data di cache terlebih dahulu jika masih dalam batas TTL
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
    console.error('[RBAC] Gagal mengambil role pengguna:', err.message);
    return null;
  }
}

// Mengambil daftar ID SPPG yang berada di bawah wewenang Kepala SPPG tertentu
async function resolveKepalaOwnedSPPGIds(userId) {
  try {
    const result = await pool.query(
      `SELECT s.id_sppg FROM sppg s WHERE s.id_user = $1 AND s.datedeleted IS NULL`,
      [parseInt(userId)]
    );
    return result.rows.map(r => r.id_sppg);
  } catch (err) {
    console.error('[RBAC] Gagal mengambil ID SPPG milik Kepala SPPG:', err.message);
    return [];
  }
}

// Menghapus cache role saat terjadi perubahan wewenang pengguna
function invalidateRoleCache(userId) {
  roleCache.delete(String(userId));
  roleCache.delete(Number(userId));
}

module.exports = { 
  resolveUserRole, 
  resolveKepalaOwnedSPPGIds, 
  invalidateRoleCache 
};
