// Helper opsi cookie refreshToken agar kompatibel baik di HTTPS maupun HTTP (staging/IP)

function isHttpsRequest(req) {
  if (!req) return false;
  if (req.secure) return true;
  const proto = String(req.headers?.['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return proto === 'https';
}

function getRefreshCookieOptions(req, { withMaxAge = true } = {}) {
  const isHttps = isHttpsRequest(req);
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
    ...(withMaxAge ? { maxAge: 7 * 24 * 60 * 60 * 1000 } : {}),
  };
}

module.exports = { getRefreshCookieOptions };
