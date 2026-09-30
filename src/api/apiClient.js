// Modul client HTTP global berbasis Fetch API untuk komunikasi frontend ke backend
// Mengelola injeksi token otorisasi, bypass header tunnel, standardisasi error, dan silent token refresh (HTTP 401)

// Ekstraksi dan normalisasi URL endpoint backend dari environment variable Vite
const rawEnvUrl = import.meta.env.VITE_API_URL;
let normalizedUrl = rawEnvUrl ? rawEnvUrl.trim() : "";

// Memastikan protokol HTTP/HTTPS terdefinisi
if (normalizedUrl && !normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://') && !normalizedUrl.startsWith('/')) {
  normalizedUrl = `https://${normalizedUrl}`;
}

// Base URL final yang digunakan di seluruh pemanggilan endpoint API
export const API_BASE = normalizedUrl 
  ? (normalizedUrl.endsWith('/api') ? normalizedUrl : `${normalizedUrl}/api`)
  : "/api";

// Membaca access token JWT dari localStorage dan menyusun header default (termasuk bypass header untuk tunnel ngrok/localtunnel)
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
  } catch (_) {
    // Fallback jika localStorage diblokir browser
  }
  return headers;
}

// Flag dan promise singleton untuk proses silent refresh token bersamaan
let isRefreshing = false;
let refreshPromise = null;

// Memperbarui access token kadaluarsa di balik layar menggunakan refresh token di HttpOnly cookie
async function performSilentRefresh() {
  if (isRefreshing && refreshPromise) {
    return refreshPromise;
  }

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      const savedRefreshToken = localStorage.getItem('mbg_refresh_token');
      const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'bypass-tunnel-reminder': 'true',
          'ngrok-skip-browser-warning': 'true',
        },
        credentials: 'include',
        body: JSON.stringify({ refreshToken: savedRefreshToken }),
      });

      if (!refreshRes.ok) {
        throw new Error('Sesi telah berakhir, silakan login kembali.');
      }

      const refreshData = await refreshRes.json();
      const newToken = refreshData.accessToken;

      if (!newToken) {
        throw new Error('Format respon refresh token tidak valid.');
      }

      localStorage.setItem('mbg_token', newToken);
      return newToken;
    } catch (err) {
      localStorage.removeItem('mbg_token');
      localStorage.removeItem('mbg_user');
      localStorage.removeItem('mbg_refresh_token');
      window.location.href = '/dapur-admin?expired=1';
      throw err;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

// Wrapper HTTP Fetch universal dengan otomatisasi header JSON, Bearer token, auto-retry 401, dan parsing error
export async function apiFetch(path, options = {}) {
  // 1. Eksekusi request awal
  let res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'bypass-tunnel-reminder': 'true',
      'ngrok-skip-browser-warning': 'true',
      ...getUserHeaders(),
      ...options.headers,
    },
  });

  // 2. Intersepsi HTTP 401 untuk auto-refresh token
  if (res.status === 401) {
    try {
      const newToken = await performSilentRefresh();

      const retryHeaders = {
        'Content-Type': 'application/json',
        'bypass-tunnel-reminder': 'true',
        'ngrok-skip-browser-warning': 'true',
        ...options.headers,
        'Authorization': `Bearer ${newToken}`
      };

      res = await fetch(`${API_BASE}${path}`, {
        credentials: 'include',
        ...options,
        headers: retryHeaders
      });
    } catch (refreshErr) {
      throw refreshErr;
    }
  }

  // 3. Penanganan error status non-2xx
  if (!res.ok) {
    if (res.status === 401) {
      localStorage.removeItem('mbg_token');
      localStorage.removeItem('mbg_user');
      localStorage.removeItem('mbg_refresh_token');
      window.location.href = '/dapur-admin?expired=1';
    }
    
    const errBody = await res.json().catch(() => ({ error: res.statusText }));
    const errorMsg = typeof errBody.error === 'string'
      ? errBody.error
      : (errBody.error?.message || errBody.message || `HTTP Error ${res.status}`);
    const error = new Error(errorMsg);
    
    error.status = res.status;
    error.detail = errBody.detail || null;
    error.field  = errBody.field  || null;
    throw error;
  }

  // 4. Kembalikan data JSON
  return res.json();
}

// Mengambil header untuk upload file multipart (tanpa Content-Type manual)
export function getUserHeadersForUpload() {
  return getUserHeaders();
}
