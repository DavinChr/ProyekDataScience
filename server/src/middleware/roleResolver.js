// middleware/roleResolver.js — Attaches resolved role to req
// ─────────────────────────────────────────────────────────────────────────────
const { resolveUserRole } = require('../config/permissions');

/**
 * Optional middleware — resolves and attaches req.userRole + req.userId
 * from the x-user-id header WITHOUT blocking the request if role is missing.
 * Use this for routes that need role info but don't enforce RBAC.
 */
async function attachUserRole(req, res, next) {
  const userId = req.headers['x-user-id'];
  if (userId && userId !== '0') {
    const role = await resolveUserRole(userId);
    if (role) {
      req.userRole = role;
      req.userId = parseInt(userId);
    }
  }
  next();
}

module.exports = { attachUserRole };
