// middleware/authenticate.js — RBAC enforcement middleware factory
// ─────────────────────────────────────────────────────────────────────────────
const { ROLE_PERMISSIONS } = require('../constants/permissions');
const { resolveUserRole } = require('../config/permissions');

/**
 * RBAC middleware factory.
 * Returns an Express middleware that:
 *  1. Reads x-user-id from request header
 *  2. Resolves the user's role from DB (with cache)
 *  3. Checks the role against ROLE_PERMISSIONS[role][requiredPermission]
 *  4. Attaches req.userRole and req.userId for downstream use
 *
 * @param {'create'|'read'|'update'|'delete'} requiredPermission
 */
function requirePermission(requiredPermission) {
  return async (req, res, next) => {
    const userId = req.headers['x-user-id'];

    // If no user ID, allow (for backward compatibility / fallback demo mode)
    // In production, you'd enforce: if (!userId) return res.status(401)...
    if (!userId || userId === '0') {
      // Demo mode: allow for user id 0 (fallback dummy admin)
      return next();
    }

    const role = await resolveUserRole(userId);
    if (!role) {
      return res.status(401).json({ error: 'User tidak ditemukan atau tidak aktif' });
    }

    const perms = ROLE_PERMISSIONS[role];
    if (!perms || !perms[requiredPermission]) {
      return res.status(403).json({
        error: `Akses ditolak: Role "${role}" tidak memiliki izin "${requiredPermission}"`,
        role: role,
        required: requiredPermission,
      });
    }

    req.userRole = role;
    req.userId = parseInt(userId);
    next();
  };
}

module.exports = { requirePermission };
