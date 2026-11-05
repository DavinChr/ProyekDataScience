// Middleware autentikasi API Key untuk endpoint External Integration API
// Membaca header X-API-Key dan memvalidasi keaktifan key di basis data

const ApiKeyService = require('../services/ApiKeyService');
const logger = require('../config/logger');

async function apiKeyAuth(req, res, next) {
  const apiKey = req.headers['x-api-key'] || req.headers['X-API-Key'];

  if (!apiKey || typeof apiKey !== 'string' || apiKey.trim() === '') {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'API Key diperlukan. Sertakan header X-API-Key pada request.',
      },
    });
  }

  try {
    const result = await ApiKeyService.validateKey(apiKey.trim());

    if (!result.valid) {
      if (result.reason === 'REVOKED') {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'API Key telah dicabut (revoked) dan tidak dapat digunakan lagi.',
          },
        });
      }

      if (result.reason === 'USER_INACTIVE') {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Akun pemilik API Key tidak aktif atau telah dinonaktifkan.',
          },
        });
      }

      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'API Key tidak valid.',
        },
      });
    }

    // Pasang metadata API key ke request (hanya prefix dan user_id, BUKAN plaintext key)
    req.apiKey = {
      id: result.key.id,
      key_prefix: result.key.key_prefix,
      name: result.key.name,
      user_id: result.key.user_id,
    };
    req.userId = result.key.user_id;

    next();
  } catch (err) {
    logger.error('Error during API Key authentication', {
      error: err.message,
      path: req.originalUrl,
    });
    return res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Terjadi kesalahan saat memvalidasi API Key.',
      },
    });
  }
}

module.exports = apiKeyAuth;
