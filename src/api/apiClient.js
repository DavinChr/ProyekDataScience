// api/apiClient.js — Generic HTTP client (base URL, RBAC header injection)
// ─────────────────────────────────────────────────────────────────────────────
// This is the ONLY place that knows about API_BASE and x-user-id header.
// Domain-specific API files import and use this — they don't construct URLs.
// ─────────────────────────────────────────────────────────────────────────────

const rawEnvUrl = import.meta.env.VITE_API_URL;
let normalizedUrl = rawEnvUrl ? rawEnvUrl.trim() : "";
if (normalizedUrl && !normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://') && !normalizedUrl.startsWith('/')) {
  normalizedUrl = `https://${normalizedUrl}`;
}
export const API_BASE = normalizedUrl 
  ? (normalizedUrl.endsWith('/api') ? normalizedUrl : `${normalizedUrl}/api`)
  : "/api";

/** Read stored JWT token for Authorization header */
function getUserHeaders() {
  const headers = { 
    'bypass-tunnel-reminder': 'true',
    'ngrok-skip-browser-warning': 'true'
  };
  try {
    const token = localStorage.getItem('mbg_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  } catch (_) {}
  return headers;
}

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

/**
 * Generic fetch wrapper with:
 *  - JSON Content-Type header
 *  - RBAC x-user-id injection from localStorage
 *  - bypass-tunnel-reminder header for Localtunnel
 *  - ngrok-skip-browser-warning header for Ngrok
 *  - Structured error parsing (preserves status, detail, field for 409/403)
 *  - Silent refresh interceptor for 401 Unauthorized
 *
 * @param {string} path      Path relative to API_BASE, e.g. '/sppg'
 * @param {object} options   Standard fetch options (method, body, headers, ...)
 * @returns {Promise<any>}   Parsed JSON response
 * @throws {Error} with .status, .detail, .field on non-2xx response
 */
export async function apiFetch(path, options = {}) {
  let res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      'bypass-tunnel-reminder': 'true',
      'ngrok-skip-browser-warning': 'true',
      ...getUserHeaders(),
      ...options.headers,
    },
    ...options,
  });

  if (res.status === 401) {
    if (!isRefreshing) {
      isRefreshing = true;
      try {
        const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'bypass-tunnel-reminder': 'true',
            'ngrok-skip-browser-warning': 'true',
          },
          credentials: 'include', // Send httpOnly refresh cookie
        });

        if (!refreshRes.ok) {
          throw new Error('Session expired');
        }

        const refreshData = await refreshRes.json();
        const newToken = refreshData.accessToken;
        localStorage.setItem('mbg_token', newToken);
        
        processQueue(null, newToken);
      } catch (err) {
        processQueue(err, null);
        localStorage.removeItem('mbg_token');
        localStorage.removeItem('mbg_user');
        window.location.href = '/login?expired=1';
        throw err;
      } finally {
        isRefreshing = false;
      }
    }

    // Wait in queue for refresh to finish
    const newToken = await new Promise((resolve, reject) => {
      failedQueue.push({ resolve, reject });
    });

    // Retry original request
    const retryHeaders = {
      'Content-Type': 'application/json',
      'bypass-tunnel-reminder': 'true',
      'ngrok-skip-browser-warning': 'true',
      ...options.headers,
      'Authorization': `Bearer ${newToken}`
    };

    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: retryHeaders
    });
  }

  if (!res.ok) {
    if (res.status === 401) {
      // Jika masih 401 setelah refresh (atau dari request lain), paksa logout
      localStorage.removeItem('mbg_token');
      localStorage.removeItem('mbg_user');
      window.location.href = '/login?expired=1';
    }
    
    const err = await res.json().catch(() => ({ error: res.statusText }));
    const error = new Error(err.error || `HTTP ${res.status}`);
    error.status = res.status;
    error.detail = err.detail || null;
    error.field  = err.field  || null;
    throw error;
  }

  return res.json();
}

/**
 * Inject user headers into a FormData request (for file uploads).
 * Used by import.api.js — cannot set Content-Type for multipart, browser does it.
 */
export function getUserHeadersForUpload() {
  return getUserHeaders();
}
