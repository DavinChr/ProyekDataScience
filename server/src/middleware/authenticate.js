// middleware/authenticate.js — RBAC enforcement middleware factory
// ─────────────────────────────────────────────────────────────────────────────
const { ROLE_PERMISSIONS } = require('../constants/permissions');
const { resolveUserRole } = require('../config/permissions');
const { verifyAccessToken } = require('../lib/crypto/jwt');
const AuthRepo = require('../repositories/AuthRepository');

/** Roles allowed to trigger bulk data import operations */
const ADMIN_ROLES = new Set(['Admin', 'Super Admin']);

/**
 * Helper: Extract & Verify Token
 */
async function getValidatedTokenData(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    // Fallback untuk backward compatibility / development testing
    const fallbackId = req.headers['x-user-id'];
    if (fallbackId && fallbackId !== '0') {
      return { id: parseInt(fallbackId), fallback: true };
    }
    return { error: 'Autentikasi diperlukan. Format: Bearer <token>', status: 401 };
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = verifyAccessToken(token);
    
    // Check if token is blacklisted (logged out)
    if (decoded.jti) {
      const isBlacklisted = await AuthRepo.isTokenBlacklisted(decoded.jti);
      if (isBlacklisted) {
        return { error: 'Token tidak valid atau sudah dicabut', status: 401 };
      }
    }
    
    return { id: decoded.id, role: decoded.role, jti: decoded.jti, exp: decoded.exp, fallback: false };
  } catch (err) {
    return { error: 'Token tidak valid atau sudah kadaluarsa', status: 401 };
  }
}

/**
 * Middleware dasar untuk rute yang butuh autentikasi (tanpa cek spesifik role/izin)
 */
async function requireAuth(req, res, next) {
  const tokenData = await getValidatedTokenData(req);
  if (tokenData.error) return res.status(tokenData.status).json({ error: tokenData.error });
  
  if (tokenData.fallback) {
    const role = await resolveUserRole(tokenData.id);
    if (!role) return res.status(401).json({ error: 'User tidak ditemukan' });
    req.userRole = role;
  } else {
    req.userRole = tokenData.role;
    req.tokenJti = tokenData.jti;
    req.tokenExp = tokenData.exp;
  }
  req.userId = tokenData.id;
  next();
}

/**
 * RBAC middleware factory.
 * Returns an Express middleware that:
 *  1. Verifies JWT token
 *  2. Checks the role against ROLE_PERMISSIONS[role][requiredPermission]
 *
 * @param {'create'|'read'|'update'|'delete'} requiredPermission
 */
function requirePermission(requiredPermission) {
  return async (req, res, next) => {
    let tokenData = await getValidatedTokenData(req);
    
    if (tokenData.error) {
      return res.status(tokenData.status).json({ error: tokenData.error });
    }

    let role = tokenData.role;
    if (tokenData.fallback || !role) {
      role = await resolveUserRole(tokenData.id);
      if (!role) {
        return res.status(401).json({ error: 'User tidak ditemukan' });
      }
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
    req.userId = tokenData.id;
    if (!tokenData.fallback) {
      req.tokenJti = tokenData.jti;
      req.tokenExp = tokenData.exp;
    }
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
  const tokenData = await getValidatedTokenData(req);
  
  if (tokenData.error || tokenData.fallback) {
     return res.status(401).json({
       error: 'Autentikasi Bearer Token diperlukan untuk operasi admin.',
     });
  }

  const role = tokenData.role || (await resolveUserRole(tokenData.id));
  if (!role) {
    return res.status(401).json({ error: 'User tidak ditemukan' });
  }

  if (!ADMIN_ROLES.has(role)) {
    return res.status(403).json({
      error: `Akses ditolak: Operasi ini hanya dapat dilakukan oleh Admin atau Super Admin (role Anda: "${role}")`,
      role,
      required: ['Admin', 'Super Admin'],
    });
  }

  req.userRole = role;
  req.userId = tokenData.id;
  req.tokenJti = tokenData.jti;
  req.tokenExp = tokenData.exp;
  next();
}

/**
 * Strict Super Admin-only middleware for user management & password resets.
 */
async function requireSuperAdminOnly(req, res, next) {
  const tokenData = await getValidatedTokenData(req);
  
  if (tokenData.error || tokenData.fallback) {
     return res.status(401).json({
       error: 'Autentikasi Bearer Token diperlukan.',
     });
  }

  const role = tokenData.role || (await resolveUserRole(tokenData.id));
  if (role !== 'Super Admin') {
    return res.status(403).json({
      error: `Akses ditolak: Fitur Manajemen User ini khusus untuk Super Admin (Role Anda: "${role}").`,
      role,
      required: 'Super Admin',
    });
  }

  req.userRole = role;
  req.userId = tokenData.id;
  req.tokenJti = tokenData.jti;
  req.tokenExp = tokenData.exp;
  next();
}

module.exports = { requireAuth, requirePermission, requireAdminOnly, requireSuperAdminOnly };
