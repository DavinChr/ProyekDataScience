// Utility penanganan token JWT (JSON Web Token) untuk autentikasi dan otorisasi sesi pengguna

const jwt = require('jsonwebtoken');
const { randomUUID } = require('crypto');
const { JWT_SECRET, JWT_REFRESH_SECRET, JWT_ACCESS_EXPIRES_IN, JWT_REFRESH_EXPIRES_IN } = require('../../config/env');

// Membuat access token (default 24 jam) yang disisipi jti (JWT ID) unik untuk fitur blacklist/revocation
function signAccessToken(payload) {
  const jti = randomUUID();
  const token = jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_ACCESS_EXPIRES_IN,
    jwtid: jti
  });
  return { token, jti };
}

// Membuat refresh token berumur panjang (default 7 hari) untuk disimpan aman pada HttpOnly Cookie
function signRefreshToken(payload) {
  const jti = randomUUID();
  const token = jwt.sign(payload, JWT_REFRESH_SECRET, {
    expiresIn: JWT_REFRESH_EXPIRES_IN,
    jwtid: jti
  });
  return token;
}

// Memvalidasi integritas dan masa berlaku access token dari header Authorization
function verifyAccessToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

// Memvalidasi integritas dan masa berlaku refresh token dari cookie
function verifyRefreshToken(token) {
  return jwt.verify(token, JWT_REFRESH_SECRET);
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken
};
