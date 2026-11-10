// Middleware autentikasi dan otorisasi berbasis peran (RBAC) serta verifikasi token JWT
// Memeriksa masa aktif token, blacklist logout, hak akses role, dan wewenang kepemilikan SPPG

const { ROLE_PERMISSIONS } = require('../constants/permissions');
const { resolveUserRole } = require('../config/permissions');
const { verifyAccessToken } = require('../lib/crypto/jwt');
const AuthRepo = require('../repositories/AuthRepository');
const { requirePasswordSetup } = require('./requirePasswordSetup');

const ADMIN_ROLES = new Set(['Admin', 'Super Admin']);

// Helper: mengekstrak dan memvalidasi token JWT dari header Authorization
async function getValidatedTokenData(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    // SECURITY: x-user-id fallback dihapus — merupakan celah auth bypass.
    // Semua request WAJIB menyertakan Bearer token JWT yang valid.
    return { error: 'Autentikasi diperlukan. Format: Bearer <token>', status: 401 };
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = verifyAccessToken(token);
    
    // Periksa apakah token sudah dicabut (blacklist akibat logout sebelumnya)
    if (decoded.jti) {
      const isBlacklisted = await AuthRepo.isTokenBlacklisted(decoded.jti);
      if (isBlacklisted) {
        return { error: 'Token tidak valid atau sudah dicabut', status: 401 };
      }
    }
    
    // Validasi status akun dan role terbaru langsung dari basis data
    const user = await AuthRepo.findUserById(decoded.id);
    if (!user || !user.isactive) {
      return { error: 'Akun tidak aktif atau telah dinonaktifkan', status: 401 };
    }

    return { 
      id: user.id_user, 
      role: user.role_nama || decoded.role, 
      jti: decoded.jti, 
      exp: decoded.exp, 
      fallback: false 
    };
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return { error: 'Token sudah kadaluarsa', status: 401 };
    }
    return { error: 'Token tidak valid', status: 401 };
  }
}

// Middleware: memvalidasi bahwa request memiliki token autentikasi yang valid
const requireAuth = async (req, res, next) => {
  try {
    const tokenData = await getValidatedTokenData(req);
    if (tokenData.error) {
      return res.status(tokenData.status || 401).json({ error: tokenData.error });
    }

    req.userId = tokenData.id;
    req.tokenJti = tokenData.jti;
    req.tokenExp = tokenData.exp;

    if (tokenData.role) {
      req.userRole = tokenData.role;
    } else {
      req.userRole = await resolveUserRole(req.userId);
    }

    next();
  } catch (err) {
    console.error('[requireAuth] Error:', err);
    return res.status(500).json({ error: 'Terjadi kesalahan internal server' });
  }
};

// Middleware Factory: memeriksa apakah role pengguna memiliki izin aksi tertentu (create/read/update/delete/export)
const requirePermission = (action) => async (req, res, next) => {
  try {
    const tokenData = await getValidatedTokenData(req);
    if (tokenData.error) {
      return res.status(tokenData.status || 401).json({ error: tokenData.error });
    }

    req.userId = tokenData.id;
    req.tokenJti = tokenData.jti;
    req.tokenExp = tokenData.exp;

    const role = tokenData.role || await resolveUserRole(req.userId);
    req.userRole = role;

    const rolePerms = ROLE_PERMISSIONS[role] || {};
    const isAllowed = Array.isArray(rolePerms) 
      ? rolePerms.includes(action) 
      : Boolean(rolePerms[action]);

    if (!isAllowed) {
      return res.status(403).json({
        error: `Akses ditolak: role "${role}" tidak memiliki izin "${action}".`,
        required_permission: action,
        user_role: role,
      });
    }

    next();
  } catch (err) {
    console.error('[requirePermission] Error:', err);
    return res.status(500).json({ error: 'Terjadi kesalahan saat memvalidasi izin akses' });
  }
};

// Middleware: memastikan hanya Admin atau Super Admin yang dapat mengakses rute
const requireAdminOnly = async (req, res, next) => {
  try {
    const tokenData = await getValidatedTokenData(req);
    if (tokenData.error) {
      return res.status(tokenData.status || 401).json({ error: tokenData.error });
    }

    req.userId = tokenData.id;
    req.tokenJti = tokenData.jti;
    req.tokenExp = tokenData.exp;

    const role = tokenData.role || await resolveUserRole(req.userId);
    req.userRole = role;

    if (!ADMIN_ROLES.has(role)) {
      return res.status(403).json({
        error: `Akses ditolak: endpoint ini hanya untuk Admin / Super Admin (role Anda: "${role}").`,
        user_role: role,
      });
    }

    next();
  } catch (err) {
    console.error('[requireAdminOnly] Error:', err);
    return res.status(500).json({ error: 'Terjadi kesalahan internal server' });
  }
};

// Middleware: memastikan hanya Super Admin yang dapat mengakses rute sensitif (seperti restore database)
const requireSuperAdminOnly = async (req, res, next) => {
  try {
    const tokenData = await getValidatedTokenData(req);
    if (tokenData.error) {
      return res.status(tokenData.status || 401).json({ error: tokenData.error });
    }

    req.userId = tokenData.id;
    req.tokenJti = tokenData.jti;
    req.tokenExp = tokenData.exp;

    const role = tokenData.role || await resolveUserRole(req.userId);
    req.userRole = role;

    if (role !== 'Super Admin') {
      return res.status(403).json({
        error: `Akses ditolak: endpoint ini hanya untuk Super Admin (role Anda: "${role}").`,
        user_role: role,
      });
    }

    next();
  } catch (err) {
    console.error('[requireSuperAdminOnly] Error:', err);
    return res.status(500).json({ error: 'Terjadi kesalahan internal server' });
  }
};

// Middleware: memvalidasi bahwa Kepala SPPG hanya dapat mengedit unit SPPG yang ditugaskan kepadanya
const requireSPPGOwnership = async (req, res, next) => {
  try {
    const tokenData = await getValidatedTokenData(req);
    if (tokenData.error) {
      return res.status(tokenData.status || 401).json({ error: tokenData.error });
    }

    req.userId = tokenData.id;
    req.tokenJti = tokenData.jti;
    req.tokenExp = tokenData.exp;

    const role = tokenData.role || await resolveUserRole(req.userId);
    req.userRole = role;

    if (ADMIN_ROLES.has(role)) {
      return next();
    }

    if (role !== 'Kepala SPPG') {
      return res.status(403).json({
        error: `Akses ditolak: role "${role}" tidak memiliki wewenang untuk aksi ini.`,
        user_role: role,
      });
    }

    const targetSPPGId = parseInt(req.params.sppg_id || req.params.id || req.body.sppg_id || req.body.id_sppg);
    if (!targetSPPGId) {
      return res.status(400).json({ error: 'ID SPPG tidak valid atau tidak disertakan.' });
    }

    const ownedSPPGId = await AuthRepo.findSPPGIdByUserId(req.userId);
    if (!ownedSPPGId) {
      return res.status(403).json({
        error: 'Akun Kepala SPPG Anda belum ditautkan ke SPPG manapun.',
        user_id: req.userId,
      });
    }

    if (ownedSPPGId !== targetSPPGId) {
      return res.status(403).json({
        error: 'Akses ditolak: Anda hanya dapat mengelola SPPG milik Anda sendiri.',
        owned_sppg_id: ownedSPPGId,
        target_sppg_id: targetSPPGId,
      });
    }

    next();
  } catch (err) {
    console.error('[requireSPPGOwnership] Error:', err);
    return res.status(500).json({ error: 'Terjadi kesalahan internal server' });
  }
};

const MASTER_DATA_MUTATION_ROLES = new Set(['Admin', 'Super Admin', 'Editor']);

// Middleware: membatasi mutasi master logistik (Koperasi, Pasar, Buruan SAE) hanya untuk Admin, Super Admin, dan Editor
const requireMasterDataMutationAuth = async (req, res, next) => {
  try {
    const tokenData = await getValidatedTokenData(req);
    if (tokenData.error) {
      return res.status(tokenData.status || 401).json({ error: tokenData.error });
    }

    req.userId = tokenData.id;
    req.tokenJti = tokenData.jti;
    req.tokenExp = tokenData.exp;

    const role = tokenData.role || await resolveUserRole(req.userId);
    req.userRole = role;

    if (!MASTER_DATA_MUTATION_ROLES.has(role)) {
      return res.status(403).json({
        error: `Akses ditolak: role "${role}" tidak diizinkan mengubah master logistik dan rantai pasok.`,
        user_role: role,
      });
    }

    next();
  } catch (err) {
    console.error('[requireMasterDataMutationAuth] Error:', err);
    return res.status(500).json({ error: 'Terjadi kesalahan internal server' });
  }
};


// Middleware: mengekstrak autentikasi jika ada token (tanpa menolak request jika tidak ada token)
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const tokenData = await getValidatedTokenData(req);
      if (!tokenData.error) {
        req.userId = tokenData.id;
        req.tokenJti = tokenData.jti;
        req.tokenExp = tokenData.exp;
        req.userRole = tokenData.role || (await resolveUserRole(req.userId));
      }
    }
  } catch (_) {
    // Abaikan error pada optional auth
  }
  next();
};

module.exports = { optionalAuth,
  requireAuth,
  requirePermission,
  requireAdminOnly,
  requireSuperAdminOnly,
  requireSPPGOwnership,
  requireMasterDataMutationAuth,
  requirePasswordSetup,
  ADMIN_ROLES,
};
