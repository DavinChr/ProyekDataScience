import { apiFetch } from './apiClient';

export async function loginApi(username, password) {
  return apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function loginGoogleApi(credential) {
  return apiFetch('/auth/google', {
    method: 'POST',
    body: JSON.stringify({ credential }),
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
