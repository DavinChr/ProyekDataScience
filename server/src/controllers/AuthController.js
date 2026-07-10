const { handle }    = require('../middleware/errorHandler');
const { validateLoginInput } = require('../validators/auth.validator');
const AuthService   = require('../services/AuthService');

/**
 * POST /api/auth/login
 * Body: { username, password }
 */
const login = handle(async (req, res) => {
  const validationError = validateLoginInput(req.body);
  if (validationError) return res.status(400).json({ error: validationError });

  const result = await AuthService.login(req.body.username, req.body.password);
  
  if (result.error) {
    if (result.first_login) {
      return res.status(403).json(result);
    }
    return res.status(result.status).json({ error: result.error });
  }

  // Set refresh token in httpOnly cookie
  res.cookie('refreshToken', result.refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });

  res.json({
    accessToken: result.accessToken,
    user: result.user
  });
});

/**
 * POST /api/auth/change-password
 * Body: { userId, newPassword }
 */
const changePassword = handle(async (req, res) => {
  const { userId, newPassword } = req.body;
  if (!userId || !newPassword) return res.status(400).json({ error: 'Data tidak lengkap' });
  
  await AuthService.changePassword(userId, newPassword);
  res.json({ success: true, message: 'Password berhasil diubah, silakan login.' });
});

/**
 * POST /api/auth/refresh
 */
const refresh = handle(async (req, res) => {
  const refreshToken = req.cookies?.refreshToken;
  if (!refreshToken) return res.status(401).json({ error: 'Refresh token tidak ada' });

  const result = await AuthService.refreshAccessToken(refreshToken);
  if (result.error) return res.status(result.status).json({ error: result.error });

  res.json({ accessToken: result.accessToken });
});

/**
 * POST /api/auth/logout
 */
const logout = handle(async (req, res) => {
  if (req.tokenJti && req.tokenExp) {
    await AuthService.logout(req.tokenJti, req.tokenExp);
  }
  res.clearCookie('refreshToken');
  res.json({ success: true, message: 'Berhasil logout' });
});

/**
 * GET /api/auth/me
 */
const me = handle(async (req, res) => {
  res.json({
    user: {
      id: req.userId,
      role: req.userRole
    }
  });
});

module.exports = { login, changePassword, refresh, logout, me };
