/**
 * @file permissions.js
 * @description Modul resolver hak akses dan role pengguna (Role-Based Access Control / RBAC).
 * Mengimplementasikan in-memory caching berbasis TTL (Time-To-Live) untuk mengurangi beban query ke database.
 * @module ConfigPermissions
 */

const pool = require('../database/connection');
const { ROLE_CACHE_TTL } = require('../constants/api');

/**
 * Cache in-memory untuk menyimpan role pengguna secara temporer.
 * Struktur data: Map<userId, { role: string, timestamp: number }>
 * @type {Map<string|number, { role: string|null, timestamp: number }>}
 */
const roleCache = new Map();

/**
 * Mengambil nama role pengguna berdasarkan ID User.
 * Logika caching:
 * 1. Periksa apakah user ID ada di cache dan belum kadaluarsa (< ROLE_CACHE_TTL).
 * 2. Jika tidak ada di cache, lakukan query SELECT ke tabel database users dan roles.
 * 3. Simpan hasil query ke cache untuk pemanggilan berikutnya.
 *
 * @async
 * @function resolveUserRole
 * @param {number|string} userId - ID unik pengguna yang akan dicek.
 * @returns {Promise<string|null>} Nama role pengguna (misalnya 'Admin', 'Kepala SPPG') atau null jika tidak ditemukan.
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
    console.error('[RBAC] Gagal mengekstrak role user:', err.message);
    return null;
  }
}

/**
 * Mengambil daftar ID SPPG yang dikelola oleh Kepala SPPG tertentu.
 * Digunakan untuk isolasi data (data tenancy) agar Kepala SPPG hanya dapat mengakses entitas miliknya.
 *
 * @async
 * @function resolveKepalaOwnedSPPGIds
 * @param {number|string} userId - ID user Kepala SPPG.
 * @returns {Promise<number[]>} Array berisi daftar id_sppg yang dikelola.
 */
async function resolveKepalaOwnedSPPGIds(userId) {
  try {
    const result = await pool.query(
      `SELECT s.id_sppg FROM sppg s WHERE s.id_user = $1 AND s.datedeleted IS NULL`,
      [parseInt(userId)]
    );
    return result.rows.map(r => r.id_sppg);
  } catch (err) {
    console.error('[RBAC] Gagal mengekstrak ID SPPG milik Kepala SPPG:', err.message);
    return [];
  }
}

/**
 * Menghapus cache role pengguna tertentu dari memori.
 * Wajib dipanggil saat ada mutasi role user agar perubahan langsung berlaku tanpa menunggu TTL habis.
 *
 * @function invalidateRoleCache
 * @param {number|string} userId - ID pengguna yang cachenya ingin diinvalidasi.
 * @returns {void}
 */
function invalidateRoleCache(userId) {
  roleCache.delete(String(userId));
  roleCache.delete(Number(userId));
}

module.exports = { 
  resolveUserRole, 
  resolveKepalaOwnedSPPGIds, 
  invalidateRoleCache 
};
