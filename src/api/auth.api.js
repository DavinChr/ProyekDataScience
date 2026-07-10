// api/auth.api.js — Auth domain API calls
import { apiFetch } from './apiClient';

/**
 * Login with username + password.
 * @returns {{ user: object }|{ error: string }}
 */
export async function loginApi(username, password) {
  return apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

/**
 * Change password for first login.
 */
export async function changePasswordApi(userId, newPassword) {
  return apiFetch('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ userId, newPassword }),
  });
}

/**
 * Logout the user (blacklist token).
 */
export async function logoutApi() {
  return apiFetch('/auth/logout', {
    method: 'POST',
  });
}
