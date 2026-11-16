// Layanan bisnis Multi-Factor Authentication (TOTP RFC 6238 dan Recovery Codes)
// ponytail: Mendukung single-device TOTP per akun; upgrade ke multi-device credential di masa depan jika dibutuhkan.

const MfaRepo = require('../repositories/MfaRepository');
const AuthRepo = require('../repositories/AuthRepository');
const {
  generateSecret,
  verifyTOTP,
  encryptSecret,
  decryptSecret,
  buildOtpAuthUri,
  generateQRCode,
  generateRecoveryCodes,
  hashRecoveryCode,
} = require('../lib/crypto/mfa');
const {
  verifyMfaSessionToken,
  signAccessToken,
  signRefreshToken,
} = require('../lib/crypto/jwt');
const { verifyPassword } = require('./AuthService');

// Inisiasi aktivasi MFA: buat secret baru, enkripsi, dan hasilkan URI + QR code
async function initiateMfaSetup(userId) {
  const user = await MfaRepo.getUserMfaData(userId);
  if (!user) return { error: 'Pengguna tidak ditemukan', status: 404 };

  const plaintextSecret = generateSecret(32);
  const encryptedSecret = encryptSecret(plaintextSecret);
  await MfaRepo.saveMfaSecret(userId, encryptedSecret);

  const otpauthUri = buildOtpAuthUri(user.username, plaintextSecret);
  const qrCode = await generateQRCode(otpauthUri);

  return {
    secret: plaintextSecret,
    uri: otpauthUri,
    qrCode,
  };
}

// Konfirmasi aktivasi MFA dengan kode 6 digit pertama dari aplikasi authenticator
async function confirmMfaSetup(userId, token) {
  const user = await MfaRepo.getUserMfaData(userId);
  if (!user) return { error: 'Pengguna tidak ditemukan', status: 404 };
  if (!user.mfa_secret_enc) {
    return { error: 'Inisialisasi MFA belum dimulai. Silakan mulai setup terlebih dahulu.', status: 400 };
  }

  const plaintextSecret = decryptSecret(user.mfa_secret_enc);
  const isValid = verifyTOTP(token, plaintextSecret);
  if (!isValid) {
    return { error: 'Kode OTP tidak valid atau kadaluarsa. Pastikan jam di perangkat Anda sinkron.', status: 400 };
  }

  await MfaRepo.enableMfa(userId);

  const rawCodes = generateRecoveryCodes(8);
  const hashedCodes = rawCodes.map(c => hashRecoveryCode(c));
  await MfaRepo.replaceRecoveryCodes(userId, hashedCodes);

  return {
    success: true,
    recoveryCodes: rawCodes,
  };
}

// Verifikasi challenge MFA saat login menggunakan kode 6-digit TOTP
async function verifyMfaChallenge(mfaSessionToken, token) {
  let decoded;
  try {
    decoded = verifyMfaSessionToken(mfaSessionToken);
  } catch (_) {
    return { error: 'Sesi verifikasi telah kadaluarsa. Silakan login kembali.', status: 401 };
  }

  const userId = decoded.id;
  const failedCount = await MfaRepo.countRecentFailedAttempts(userId, 15);
  if (failedCount >= 5) {
    return {
      error: 'Terlalu banyak percobaan kode verifikasi yang salah. Akun terkunci sementara selama 15 menit.',
      status: 429,
    };
  }

  const user = await MfaRepo.getUserMfaData(userId);
  if (!user || !user.mfa_enabled || !user.mfa_secret_enc) {
    return { error: 'Autentikasi dua faktor tidak aktif pada akun ini.', status: 400 };
  }

  const plaintextSecret = decryptSecret(user.mfa_secret_enc);
  const isValid = verifyTOTP(token, plaintextSecret);

  if (!isValid) {
    await MfaRepo.recordAttempt(userId, false);
    const remaining = Math.max(0, 5 - (failedCount + 1));
    return {
      error: `Kode verifikasi salah. Sisa kesempatan sebelum terkunci: ${remaining} kali.`,
      status: 401,
    };
  }

  await MfaRepo.recordAttempt(userId, true);

  const sppgId = await AuthRepo.findSPPGIdByUserId(user.id_user);
  const userPayload = {
    id: user.id_user,
    username: user.username,
    email: user.email,
    role: user.role_nama,
    sppgId: sppgId || null,
    mfaEnabled: true,
  };

  const { token: accessToken } = signAccessToken({ id: userPayload.id, role: userPayload.role });
  const refreshToken = signRefreshToken({ id: userPayload.id });

  return { accessToken, refreshToken, user: userPayload };
}


// Verifikasi challenge MFA menggunakan Recovery Code (jika ponsel hilang / tidak dapat diakses)
async function recoverMfaChallenge(mfaSessionToken, recoveryCode) {
  let decoded;
  try {
    decoded = verifyMfaSessionToken(mfaSessionToken);
  } catch (_) {
    return { error: 'Sesi verifikasi telah kadaluarsa. Silakan login kembali.', status: 401 };
  }

  const userId = decoded.id;
  const failedCount = await MfaRepo.countRecentFailedAttempts(userId, 15);
  if (failedCount >= 5) {
    return {
      error: 'Terlalu banyak percobaan kode yang salah. Akun terkunci sementara selama 15 menit.',
      status: 429,
    };
  }

  const user = await MfaRepo.getUserMfaData(userId);
  if (!user || !user.mfa_enabled) {
    return { error: 'MFA tidak aktif pada akun ini.', status: 400 };
  }

  const codeHash = hashRecoveryCode(recoveryCode);
  const validCodeId = await MfaRepo.findValidRecoveryCode(userId, codeHash);

  if (!validCodeId) {
    await MfaRepo.recordAttempt(userId, false);
    return {
      error: 'Kode pemulihan tidak valid atau sudah pernah digunakan.',
      status: 401,
    };
  }

  await MfaRepo.markRecoveryCodeUsed(validCodeId);
  await MfaRepo.recordAttempt(userId, true);

  const remainingCodes = await MfaRepo.countRemainingRecoveryCodes(userId);
  const sppgId = await AuthRepo.findSPPGIdByUserId(user.id_user);
  const userPayload = {
    id: user.id_user,
    username: user.username,
    email: user.email,
    role: user.role_nama,
    sppgId: sppgId || null,
    mfaEnabled: true,
  };

  const { token: accessToken } = signAccessToken({ id: userPayload.id, role: userPayload.role });
  const refreshToken = signRefreshToken({ id: userPayload.id });

  return { accessToken, refreshToken, user: userPayload, remainingCodes };
}

// Menonaktifkan MFA (membutuhkan password saat ini dan token OTP atau recovery code)
async function disableMfa(userId, password, tokenOrCode) {
  const user = await MfaRepo.getUserMfaData(userId);
  if (!user) return { error: 'Pengguna tidak ditemukan', status: 404 };
  if (!user.mfa_enabled) return { error: 'MFA memang belum aktif', status: 400 };

  const isPasswordValid = await verifyPassword(password, user.password);
  if (!isPasswordValid) return { error: 'Password tidak sesuai', status: 401 };

  let isOtpValid = false;
  if (user.mfa_secret_enc && tokenOrCode) {
    try {
      const plaintextSecret = decryptSecret(user.mfa_secret_enc);
      isOtpValid = verifyTOTP(tokenOrCode, plaintextSecret);
    } catch (_) {}
  }

  if (!isOtpValid && tokenOrCode) {
    const codeHash = hashRecoveryCode(tokenOrCode);
    const validCodeId = await MfaRepo.findValidRecoveryCode(userId, codeHash);
    if (validCodeId) {
      await MfaRepo.markRecoveryCodeUsed(validCodeId);
      isOtpValid = true;
    }
  }

  if (!isOtpValid) {
    return { error: 'Kode OTP atau kode pemulihan tidak valid', status: 400 };
  }

  await MfaRepo.disableMfa(userId);
  return { success: true };
}

// Mengambil status MFA dan sisa recovery codes pengguna
async function getMfaStatus(userId) {
  const user = await MfaRepo.getUserMfaData(userId);
  if (!user) return { error: 'Pengguna tidak ditemukan', status: 404 };

  const remainingCodes = user.mfa_enabled
    ? await MfaRepo.countRemainingRecoveryCodes(userId)
    : 0;

  return {
    mfaEnabled: Boolean(user.mfa_enabled),
    enabledAt: user.mfa_enabled_at,
    remainingRecoveryCodes: remainingCodes,
  };
}

// Regenerasi daftar recovery code baru (memerlukan token OTP valid)
async function regenerateRecoveryCodes(userId, token) {
  const user = await MfaRepo.getUserMfaData(userId);
  if (!user || !user.mfa_enabled || !user.mfa_secret_enc) {
    return { error: 'MFA tidak aktif', status: 400 };
  }

  const plaintextSecret = decryptSecret(user.mfa_secret_enc);
  const isValid = verifyTOTP(token, plaintextSecret);
  if (!isValid) {
    return { error: 'Kode OTP tidak valid', status: 401 };
  }

  const rawCodes = generateRecoveryCodes(8);
  const hashedCodes = rawCodes.map(c => hashRecoveryCode(c));
  await MfaRepo.replaceRecoveryCodes(userId, hashedCodes);

  return { success: true, recoveryCodes: rawCodes };
}

module.exports = {
  initiateMfaSetup,
  confirmMfaSetup,
  verifyMfaChallenge,
  recoverMfaChallenge,
  disableMfa,
  getMfaStatus,
  regenerateRecoveryCodes,
};
