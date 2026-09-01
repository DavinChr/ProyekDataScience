/**
 * @file jwt.js
 * @description Modul enkapsulasi operasi kriptografi JSON Web Token (JWT).
 * Mengelola penandatanganan (sign) dan verifikasi (verify) token akses berumur pendek (15m)
 * serta token refresh berumur panjang (7d).
 * @module LibCryptoJWT
 */

const jwt = require('jsonwebtoken');
const { randomUUID } = require('crypto');
const { JWT_SECRET, JWT_REFRESH_SECRET } = require('../../config/env');

/**
 * Menandatangani Access Token JWT berumur pendek (15 menit).
 * Menyertakan UUID unik (jti / JWT ID) agar token dapat dicabut secara individual (token revocation/blacklisting).
 *
 * @function signAccessToken
 * @param {object} payload - Payload data pengguna (misal: { id, role }).
 * @returns {{ token: string, jti: string }} Objek berisi string token dan ID unik jti.
 */
function signAccessToken(payload) {
  const jti = randomUUID();
  const token = jwt.sign(payload, JWT_SECRET, {
    expiresIn: '15m',
    jwtid: jti
  });
  return { token, jti };
}

/**
 * Menandatangani Refresh Token JWT berumur panjang (7 hari).
 * Token ini biasanya dikirim ke browser dalam bentuk HttpOnly Cookie.
 *
 * @function signRefreshToken
 * @param {object} payload - Payload identitas pengguna (misal: { id }).
 * @returns {string} String token refresh JWT.
 */
function signRefreshToken(payload) {
  const token = jwt.sign(payload, JWT_REFRESH_SECRET, {
    expiresIn: '7d'
  });
  return token;
}

/**
 * Memverifikasi integritas dan masa berlaku Access Token.
 *
 * @function verifyAccessToken
 * @param {string} token - String token JWT dari header Authorization.
 * @returns {object} Payload hasil dekode token jika tanda tangan valid dan belum kadaluarsa.
 * @throws {jwt.JsonWebTokenError|jwt.TokenExpiredError} Jika token rusak atau kadaluarsa.
 */
function verifyAccessToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

/**
 * Memverifikasi integritas dan masa berlaku Refresh Token.
 *
 * @function verifyRefreshToken
 * @param {string} token - String token refresh JWT dari cookie.
 * @returns {object} Payload hasil dekode refresh token.
 * @throws {jwt.JsonWebTokenError|jwt.TokenExpiredError} Jika refresh token tidak valid atau kadaluarsa.
 */
function verifyRefreshToken(token) {
  return jwt.verify(token, JWT_REFRESH_SECRET);
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken
};
