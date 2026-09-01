/**
 * @file apiClient.js
 * @description Modul client HTTP global berbasis Fetch API untuk komunikasi frontend ke backend.
 * Bertanggung jawab atas injeksi token otorisasi, penanganan header tunnel, standardisasi error,
 * serta mekanisme silent token refresh saat access token kadaluarsa (HTTP 401).
 * @module ApiClient
 */

// Ekstraksi dan normalisasi URL endpoint backend dari environment variable Vite
const rawEnvUrl = import.meta.env.VITE_API_URL;
let normalizedUrl = rawEnvUrl ? rawEnvUrl.trim() : "";

// Memastikan protokol HTTP/HTTPS terdefinisi jika pengguna hanya memasukkan domain mentah
if (normalizedUrl && !normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://') && !normalizedUrl.startsWith('/')) {
  normalizedUrl = `https://${normalizedUrl}`;
}

/**
 * Base URL final yang digunakan di seluruh pemanggilan endpoint API.
 * @constant {string}
 */
export const API_BASE = normalizedUrl 
  ? (normalizedUrl.endsWith('/api') ? normalizedUrl : `${normalizedUrl}/api`)
  : "/api";

/**
 * Membaca access token JWT yang tersimpan di localStorage dan menyusun header default.
 * Header bypass ditambahkan untuk mencegah halaman intercept dari layanan tunneling (Localtunnel/Ngrok).
 *
 * @returns {Record<string, string>} Objek key-value header request.
 */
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
    // Penanganan fallback jika akses localStorage diblokir oleh kebijakan browser
  }
  return headers;
}

/** Flag status untuk memastikan proses refresh token hanya dieksekusi satu kali secara bersamaan */
let isRefreshing = false;

/** Promise singleton untuk request refresh token yang sedang berjalan */
let refreshPromise = null;

/**
 * Mengeksekusi silent token refresh menggunakan refresh token yang tersimpan di httpOnly cookie.
 * Menggunakan Singleton Promise untuk mencegah race condition dan deadlock ketika banyak request
 * paralel menerima HTTP 401 secara bersamaan.
 *
 * @async
 * @function performSilentRefresh
 * @returns {Promise<string>} Token akses baru yang berhasil diperoleh.
 * @throws {Error} Jika sesi kadaluarsa atau endpoint refresh mengembalikan status non-2xx.
 */
async function performSilentRefresh() {
  if (isRefreshing && refreshPromise) {
    return refreshPromise;
  }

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
        // 'credentials: include' wajib disertakan agar browser mengirim cookie refresh token httpOnly
        credentials: 'include',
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
      // Hapus data autentikasi lokal saat refresh gagal untuk mencegah state kotor
      localStorage.removeItem('mbg_token');
      localStorage.removeItem('mbg_user');
      window.location.href = '/login?expired=1';
      throw err;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Wrapper HTTP Fetch universal dengan otomatisasi:
 * 1. Default Content-Type JSON.
 * 2. Injeksi Authorization Bearer token dari storage lokal.
 * 3. Mekanisme interceptor dan antrean retry otomatis ketika token kadaluarsa (HTTP 401).
 * 4. Pemetaan error terstruktur (status, detail, field validasi).
 *
 * @async
 * @function apiFetch
 * @param {string} path - Path rute endpoint relatif terhadap API_BASE (contoh: '/sppg').
 * @param {RequestInit} [options={}] - Opsi standar Fetch API (method, body, headers, signal, dll).
 * @returns {Promise<any>} Hasil parsing data JSON dari respon server.
 * @throws {Error & { status: number, detail: any, field: string|null }} Error HTTP dengan metadata status dan detail validasi.
 */
export async function apiFetch(path, options = {}) {
  // 1. Eksekusi request awal dengan header otorisasi aktif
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

  // 2. Intersepsi status 401 (Unauthorized) untuk memperbarui access token
  if (res.status === 401) {
    try {
      // Menunggu penyelesaian refresh token (baik sebagai pemrakarsa atau listener promise)
      const newToken = await performSilentRefresh();

      // Susun ulang header dengan token baru untuk percobaan request ulang
      const retryHeaders = {
        'Content-Type': 'application/json',
        'bypass-tunnel-reminder': 'true',
        'ngrok-skip-browser-warning': 'true',
        ...options.headers,
        'Authorization': `Bearer ${newToken}`
      };

      // Eksekusi ulang request yang sempat gagal
      res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: retryHeaders
      });
    } catch (refreshErr) {
      // Jika refresh token gagal total, lempar error untuk menghentikan pemrosesan
      throw refreshErr;
    }
  }

  // 3. Penanganan respon status HTTP non-2xx (4xx, 5xx)
  if (!res.ok) {
    // Jika masih menerima 401 setelah percobaan refresh token, paksa pengalihan ke halaman login
    if (res.status === 401) {
      localStorage.removeItem('mbg_token');
      localStorage.removeItem('mbg_user');
      window.location.href = '/login?expired=1';
    }
    
    // Parsing payload error dari backend; berikan fallback jika response bukan JSON
    const errBody = await res.json().catch(() => ({ error: res.statusText }));
    const error = new Error(errBody.error || `HTTP Error ${res.status}`);
    
    // Lampirkan metadata penting ke objek error untuk kebutuhan visualisasi form di UI
    error.status = res.status;
    error.detail = errBody.detail || null;
    error.field  = errBody.field  || null;
    throw error;
  }

  // 4. Return data hasil parsing JSON pada status sukses (2xx)
  return res.json();
}

/**
 * Mengambil header otorisasi dan tunnel untuk payload bertipe FormData (upload file).
 * Header 'Content-Type' sengaja tidak disetel agar browser secara otomatis menentukan
 * multipart/form-data beserta boundary delimiter yang valid.
 *
 * @function getUserHeadersForUpload
 * @returns {Record<string, string>} Objek header tanpa deklarasi Content-Type manual.
 */
export function getUserHeadersForUpload() {
  return getUserHeaders();
}
