/**
 * @file authenticate.js
 * @description Middleware factory untuk penegakan otorisasi berbasis peran (Role-Based Access Control / RBAC)
 * dan verifikasi token autentikasi JWT.
 * @module MiddlewareAuthenticate
 */

const { ROLE_PERMISSIONS } = require('../constants/permissions');
const { resolveUserRole } = require('../config/permissions');
const { verifyAccessToken } = require('../lib/crypto/jwt');
const AuthRepo = require('../repositories/AuthRepository');

/**
 * Himpunan (Set) peran administratif yang diizinkan melakukan operasi batch/impor data sensitif.
 * Menggunakan Set untuk efisiensi pencarian O(1).
 * @type {Set<string>}
 */
const ADMIN_ROLES = new Set(['Admin', 'Super Admin']);

/**
 * Fungsi pembantu (helper) untuk mengekstrak dan memverifikasi token JWT dari header Authorization.
 *
 * Mengapa logika fallback 'x-user-id' disertakan?
 * Untuk memudahkan pengujian lokal / backward compatibility selama fase migrasi API.
 *
 * @async
 * @function getValidatedTokenData
 * @param {import('express').Request} req - Objek request Express.
 * @returns {Promise<{ id?: number, role?: string, jti?: string, exp?: number, fallback?: boolean, error?: string, status?: number }>}
 */
async function getValidatedTokenData(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    const fallbackId = req.headers['x-user-id'];
    if (fallbackId && fallbackId !== '0') {
      return { id: parseInt(fallbackId), fallback: true };
    }
    return { error: 'Autentikasi diperlukan. Format: Bearer <token>', status: 401 };
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = verifyAccessToken(token);
    
    // Periksa apakah token sudah masuk daftar blacklist (misalnya akibat aksi logout sebelumnya)
    if (decoded.jti) {
      const isBlacklisted = await AuthRepo.isTokenBlacklisted(decoded.jti);
      if (isBlacklisted) {
        return { error: 'Token tidak valid atau sudah dicabut', status: 401 };
      }
    }
    
    return { 
      id: decoded.id, 
      role: decoded.role, 
      jti: decoded.jti, 
      exp: decoded.exp, 
      fallback: false 
    };
  } catch (err) {
    return { error: 'Token tidak valid atau sudah kadaluarsa', status: 401 };
  }
}

/**
 * Middleware dasar untuk rute yang membutuhkan autentikasi pengguna tanpa memeriksa izin spesifik.
 *
 * @async
 * @function requireAuth
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 * @param {import('express').NextFunction} next - Fungsi callback Express.
 * @returns {Promise<void|import('express').Response>}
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
 * Factory middleware RBAC (Role-Based Access Control).
 * Memeriksa apakah role pengguna memiliki izin yang diminta pada matriks ROLE_PERMISSIONS.
 *
 * @function requirePermission
 * @param {'create'|'read'|'update'|'delete'} requiredPermission - Jenis aksi CRUD yang diminta.
 * @returns {import('express').RequestHandler} Middleware Express untuk validasi izin.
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
 * Middleware ketat khusus peran Admin dan Super Admin.
 * Menolak secara mutlak mode fallback 'x-user-id' untuk mengamankan operasi berkas sensitif (seperti impor batch data).
 *
 * Mengapa diletakkan sebelum middleware upload (multer)?
 * Agar request yang tidak memiliki hak akses ditolak sebelum server mengalokasikan memori untuk file payload.
 *
 * @async
 * @function requireAdminOnly
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 * @param {import('express').NextFunction} next - Fungsi callback Express.
 * @returns {Promise<void|import('express').Response>}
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
 * Middleware ketat khusus peran Super Admin untuk manajemen akun pengguna dan reset kata sandi.
 *
 * @async
 * @function requireSuperAdminOnly
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 * @param {import('express').NextFunction} next - Fungsi callback Express.
 * @returns {Promise<void|import('express').Response>}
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

module.exports = { 
  requireAuth, 
  requirePermission, 
  requireAdminOnly, 
  requireSuperAdminOnly 
};
