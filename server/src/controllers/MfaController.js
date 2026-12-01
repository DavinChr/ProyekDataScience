// Controller endpoint Multi-Factor Authentication (MFA / TOTP)
// Menangani inisiasi QR code, verifikasi setup, challenge login, recovery code, dan nonaktivasi MFA

const { handle } = require('../middleware/errorHandler');
const MfaService = require('../services/MfaService');
const { getRefreshCookieOptions } = require('../utils/cookieHelper');

// Helper untuk menyetel cookie refreshToken secara aman (HttpOnly)
function setRefreshCookie(req, res, refreshToken) {
  res.cookie('refreshToken', refreshToken, getRefreshCookieOptions(req));
}

// Inisiasi setup MFA: hasilkan secret dan QR code
const setup = handle(async (req, res) => {
  const result = await MfaService.initiateMfaSetup(req.userId);
  if (result.error) return res.status(result.status || 400).json({ error: result.error });
  res.json(result);
});

// Konfirmasi setup MFA dengan token 6 digit pertama
const confirmSetup = handle(async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: 'Kode verifikasi 6-digit wajib diisi' });

  const result = await MfaService.confirmMfaSetup(req.userId, token);
  if (result.error) return res.status(result.status || 400).json({ error: result.error });
  res.json(result);
});

// Verifikasi challenge MFA saat login dengan token TOTP
const verify = handle(async (req, res) => {
  const { mfaSessionToken, token } = req.body;
  if (!mfaSessionToken || !token) {
    return res.status(400).json({ error: 'Token sesi dan kode verifikasi wajib diisi' });
  }

  const result = await MfaService.verifyMfaChallenge(mfaSessionToken, token);
  if (result.error) return res.status(result.status || 400).json({ error: result.error });

  setRefreshCookie(req, res, result.refreshToken);
  res.json({
    accessToken: result.accessToken,
    user: result.user,
  });
});

// Verifikasi challenge MFA dengan Recovery Code (backup jika HP hilang)
const recover = handle(async (req, res) => {
  const { mfaSessionToken, recoveryCode } = req.body;
  if (!mfaSessionToken || !recoveryCode) {
    return res.status(400).json({ error: 'Token sesi dan kode pemulihan wajib diisi' });
  }

  const result = await MfaService.recoverMfaChallenge(mfaSessionToken, recoveryCode);
  if (result.error) return res.status(result.status || 400).json({ error: result.error });

  setRefreshCookie(req, res, result.refreshToken);
  res.json({
    accessToken: result.accessToken,
    user: result.user,
    remainingCodes: result.remainingCodes,
  });
});

// Menonaktifkan MFA pengguna
const disable = handle(async (req, res) => {
  const { password, token } = req.body;
  if (!password || !token) {
    return res.status(400).json({ error: 'Password dan kode verifikasi wajib diisi' });
  }

  const result = await MfaService.disableMfa(req.userId, password, token);
  if (result.error) return res.status(result.status || 400).json({ error: result.error });
  res.json(result);
});

// Mengambil status MFA pengguna saat ini
const status = handle(async (req, res) => {
  const result = await MfaService.getMfaStatus(req.userId);
  if (result.error) return res.status(result.status || 400).json({ error: result.error });
  res.json(result);
});

// Regenerasi daftar recovery code baru
const regenerateCodes = handle(async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: 'Kode verifikasi 6-digit wajib diisi' });

  const result = await MfaService.regenerateRecoveryCodes(req.userId, token);
  if (result.error) return res.status(result.status || 400).json({ error: result.error });
  res.json(result);
});

module.exports = {
  setup,
  confirmSetup,
  verify,
  recover,
  disable,
  status,
  regenerateCodes,
};
