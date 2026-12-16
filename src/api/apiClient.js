// Fetch wrapper: Bearer token, one silent refresh on 401, one session-expiry exit.

const rawEnvUrl = import.meta.env.VITE_API_URL;
let normalizedUrl = rawEnvUrl ? rawEnvUrl.trim().replace(/\/+$/, '') : '';

if (normalizedUrl && !normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://') && !normalizedUrl.startsWith('/')) {
  normalizedUrl = `https://${normalizedUrl}`;
}

export const API_BASE = normalizedUrl
  ? (normalizedUrl.endsWith('/api') ? normalizedUrl : `${normalizedUrl}/api`)
  : '/api';

/**
 * Mengubah path media lokal (misal: /uploads/sppg/xxx.png) menjadi URL yang valid
 * di seluruh mode deployment (same-origin Docker/Nginx, Vite proxy, maupun remote VITE_API_URL).
 */
export function getMediaUrl(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return '';
  const trimmed = rawPath.trim();
  if (!trimmed) return '';

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }

  // Normalisasi separator Windows (\) & hilangkan prefix /api yang tidak sengaja menempel pada /uploads
  let cleanPath = trimmed.replace(/\\/g, '/').replace(/^\/+/, '');
  if (cleanPath.startsWith('api/uploads/')) {
    cleanPath = cleanPath.slice(4);
  }
  cleanPath = `/${cleanPath}`;

  // Encode karakter spasi atau karakter khusus pada nama file tanpa double-encode
  let encodedPath = cleanPath;
  try {
    encodedPath = encodeURI(decodeURI(cleanPath));
  } catch (_) {
    encodedPath = encodeURI(cleanPath);
  }

  if (normalizedUrl) {
    const origin = normalizedUrl.replace(/\/api\/?$/, '').replace(/\/+$/, '');
    if (origin) {
      return `${origin}${encodedPath}`;
    }
  }
  return encodedPath;
}

export function getUserHeaders() {
  const headers = {
    'bypass-tunnel-reminder': 'true',
    'ngrok-skip-browser-warning': 'true',
  };
  try {
    const token = localStorage.getItem('mbg_token');
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch (_) { /* localStorage blocked */ }
  return headers;
}

export function getUserHeadersForUpload() {
  return getUserHeaders();
}

let isRefreshing = false;
let refreshPromise = null;
let sessionExpired = false;

export function resetSessionGuard() {
  sessionExpired = false;
}

function clearAuthStorage() {
  localStorage.removeItem('mbg_token');
  localStorage.removeItem('mbg_user');
  localStorage.removeItem('mbg_refresh_token');
}

export function expireSession() {
  if (sessionExpired) return;
  sessionExpired = true;
  clearAuthStorage();
  window.dispatchEvent(new Event('mbg:session-expired'));
  if (!window.location.pathname.includes('dapur-admin')) {
    window.location.assign('/dapur-admin?expired=1');
  }
}

function skipRefresh(path) {
  if (path === '/auth/me' || path === '/auth/logout') return false;
  return path.startsWith('/auth/');
}

async function performSilentRefresh() {
  if (isRefreshing && refreshPromise) return refreshPromise;

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'bypass-tunnel-reminder': 'true',
          'ngrok-skip-browser-warning': 'true',
        },
        credentials: 'include',
      });

      if (!refreshRes.ok) throw new Error('Sesi telah berakhir, silakan login kembali.');

      const refreshData = await refreshRes.json();
      if (!refreshData.accessToken) throw new Error('Format respon refresh token tidak valid.');

      localStorage.setItem('mbg_token', refreshData.accessToken);
      if (refreshData.user) {
        localStorage.setItem('mbg_user', JSON.stringify(refreshData.user));
        window.dispatchEvent(new CustomEvent('mbg:user-updated', { detail: refreshData.user }));
      }
      return refreshData.accessToken;
    } catch (err) {
      expireSession();
      throw err;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

function httpError(res, body) {
  const errorMsg = typeof body.error === 'string'
    ? body.error
    : (body.error?.message || body.message || `HTTP Error ${res.status}`);
  const error = new Error(errorMsg);
  error.status = res.status;
  error.detail = body.detail || null;
  error.field = body.field || null;
  return error;
}

export async function apiFetch(path, options = {}) {
  const { headers: extraHeaders, body, ...rest } = options;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const requestedMethod = String(rest.method || 'GET').toUpperCase();
  const shouldOverride = requestedMethod === 'PUT' || requestedMethod === 'DELETE';
  const effectiveMethod = shouldOverride ? 'POST' : requestedMethod;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    'bypass-tunnel-reminder': 'true',
    'ngrok-skip-browser-warning': 'true',
    ...(shouldOverride ? { 'X-HTTP-Method-Override': requestedMethod } : {}),
    ...getUserHeaders(),
    ...extraHeaders,
  };

  let res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    body,
    ...rest,
    method: effectiveMethod,
    headers,
  });

  if (res.status === 401 && !skipRefresh(path)) {
    try {
      const newToken = await performSilentRefresh();
      res = await fetch(`${API_BASE}${path}`, {
        credentials: 'include',
        body,
        ...rest,
        method: effectiveMethod,
        headers: { ...headers, Authorization: `Bearer ${newToken}` },
      });
    } catch (refreshErr) {
      throw refreshErr;
    }
  }

  if (!res.ok) {
    if (res.status === 401 && !skipRefresh(path)) expireSession();
    const errBody = await res.json().catch(() => ({ error: res.statusText }));
    throw httpError(res, errBody);
  }

  return res.json();
}
