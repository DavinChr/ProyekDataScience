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
