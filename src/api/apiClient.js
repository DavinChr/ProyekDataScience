// api/apiClient.js — Generic HTTP client (base URL, RBAC header injection)
// ─────────────────────────────────────────────────────────────────────────────
// This is the ONLY place that knows about API_BASE and x-user-id header.
// Domain-specific API files import and use this — they don't construct URLs.
// ─────────────────────────────────────────────────────────────────────────────

export const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

/** Read stored user ID for RBAC header injection */
function getUserHeaders() {
  try {
    const saved = localStorage.getItem('mbg_user');
    if (saved) {
      const u = JSON.parse(saved);
      if (u?.id) return { 'x-user-id': String(u.id) };
    }
  } catch (_) {}
  return {};
}

/**
 * Generic fetch wrapper with:
 *  - JSON Content-Type header
 *  - RBAC x-user-id injection from localStorage
 *  - Structured error parsing (preserves status, detail, field for 409/403)
 *
 * @param {string} path      Path relative to API_BASE, e.g. '/sppg'
 * @param {object} options   Standard fetch options (method, body, headers, ...)
 * @returns {Promise<any>}   Parsed JSON response
 * @throws {Error} with .status, .detail, .field on non-2xx response
 */
export async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...getUserHeaders(),
      ...options.headers,
    },
    ...options,
  });

  if (!res.ok) {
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
