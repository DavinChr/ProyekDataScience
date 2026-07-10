// middleware/authenticate.js — RBAC enforcement middleware factory
// ─────────────────────────────────────────────────────────────────────────────
const { ROLE_PERMISSIONS } = require('../constants/permissions');
const { resolveUserRole } = require('../config/permissions');

/** Roles allowed to trigger bulk data import operations */
const ADMIN_ROLES = new Set(['Admin', 'Super Admin']);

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

/**
 * Strict admin-only middleware for sensitive bulk operations (import, log deletion).
 * Unlike requirePermission, this:
 *  - NEVER allows demo mode (userId=0 or missing header → 401)
 *  - Only grants access to 'Admin' and 'Super Admin' roles
 *
 * Order: place BEFORE multer on upload routes to reject unauthenticated
 * requests before any file is parsed into memory.
 */
async function requireAdminOnly(req, res, next) {
  const userId = req.headers['x-user-id'];

  // Hard reject — no anonymous access for bulk operations
  if (!userId || userId === '0') {
    return res.status(401).json({
      error: 'Autentikasi diperlukan. Sertakan header x-user-id yang valid.',
    });
  }

  const role = await resolveUserRole(userId);
  if (!role) {
    return res.status(401).json({ error: 'User tidak ditemukan atau tidak aktif' });
  }

  if (!ADMIN_ROLES.has(role)) {
    return res.status(403).json({
      error: `Akses ditolak: Operasi ini hanya dapat dilakukan oleh Admin atau Super Admin (role Anda: "${role}")`,
      role,
      required: ['Admin', 'Super Admin'],
    });
  }

  req.userRole = role;
  req.userId = parseInt(userId);
  next();
}

module.exports = { requirePermission, requireAdminOnly };

