// Pemanggilan API untuk domain autentikasi pengguna (login, ubah password pertama kali, logout)

import { apiFetch } from './apiClient';

// Mengirim kredensial username dan password untuk login ke sistem
export async function loginApi(username, password) {
  return apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

// Mengganti kata sandi saat pengguna pertama kali login
export async function changePasswordApi(userId, newPassword) {
  return apiFetch('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ userId, newPassword }),
  });
}

// Melakukan logout dan mencabut token otorisasi aktif
export async function logoutApi() {
  return apiFetch('/auth/logout', {
    method: 'POST',
  });
}
