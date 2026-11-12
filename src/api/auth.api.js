import { apiFetch } from './apiClient';

export async function loginApi(username, password) {
  return apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function changePasswordApi(userId, newPassword, oldPassword) {
  return apiFetch('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ userId, newPassword, oldPassword }),
  });
}

// Melakukan logout dan mencabut token otorisasi aktif
export async function logoutApi() {
  return apiFetch('/auth/logout', {
    method: 'POST',
  });
}

// Verifikasi challenge kode OTP saat login
export async function mfaVerifyApi(mfaSessionToken, token) {
  return apiFetch('/auth/mfa/verify', {
    method: 'POST',
    body: JSON.stringify({ mfaSessionToken, token }),
  });
}

// Verifikasi challenge recovery code saat login jika kehilangan akses authenticator
export async function mfaRecoverApi(mfaSessionToken, recoveryCode) {
  return apiFetch('/auth/mfa/recover', {
    method: 'POST',
    body: JSON.stringify({ mfaSessionToken, recoveryCode }),
  });
}

// Mengambil status MFA akun saat ini
export async function mfaStatusApi() {
  return apiFetch('/auth/mfa/status');
}

// Inisiasi setup aktivasi MFA (mengembalikan secret dan QR code data URL)
export async function mfaSetupApi() {
  return apiFetch('/auth/mfa/setup', {
    method: 'POST',
  });
}

// Konfirmasi aktivasi MFA dengan kode uji coba pertama
export async function mfaConfirmSetupApi(token) {
  return apiFetch('/auth/mfa/confirm', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

// Menonaktifkan MFA dengan kata sandi dan kode verifikasi
export async function mfaDisableApi(password, token) {
  return apiFetch('/auth/mfa/disable', {
    method: 'POST',
    body: JSON.stringify({ password, token }),
  });
}

// Regenerasi daftar recovery code baru
export async function mfaRegenerateCodesApi(token) {
  return apiFetch('/auth/mfa/regenerate-codes', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

