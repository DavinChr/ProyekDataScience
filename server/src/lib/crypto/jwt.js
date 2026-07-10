// src/lib/crypto/jwt.js
const jwt = require('jsonwebtoken');
const { randomUUID } = require('crypto');
const { JWT_SECRET, JWT_REFRESH_SECRET } = require('../../config/env');

function signAccessToken(payload) {
  const jti = randomUUID();
  const token = jwt.sign(payload, JWT_SECRET, {
    expiresIn: '15m',
    jwtid: jti
  });
  return { token, jti };
}

function signRefreshToken(payload) {
  const token = jwt.sign(payload, JWT_REFRESH_SECRET, {
    expiresIn: '7d'
  });
  return token;
}

function verifyAccessToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

function verifyRefreshToken(token) {
  return jwt.verify(token, JWT_REFRESH_SECRET);
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken
};
