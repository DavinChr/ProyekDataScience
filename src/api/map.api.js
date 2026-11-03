// Pemanggilan API untuk data referensi geografis (Pasar, Kebun Buruan SAE) serta operasi Impor/Ekspor Excel

import { apiFetch, API_BASE, getUserHeadersForUpload, expireSession } from './apiClient';

// Mengambil seluruh data Pasar aktif
export const getPasar     = () => apiFetch('/pasar');

// Mengambil seluruh data kebun Buruan SAE beserta komoditi panennya
export const getBuruanSae = () => apiFetch('/buruan-sae');

// Mengunggah file fisik Excel (.xlsx) menggunakan multipart FormData (Pipeline Impor V1)
export async function importExcel(file) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE}/import/excel`, {
    method: 'POST',
    headers: getUserHeadersForUpload(),
    body: formData,
  });
  if (res.status === 401) {
    expireSession();
    throw new Error('Sesi telah berakhir, silakan login kembali.');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    const error = new Error(err.error || `HTTP ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return res.json();
}

// Mengirim payload JSON hasil parsing frontend ke endpoint backend (Pipeline Impor V2)
export async function importExcelV2(payload) {
  return await apiFetch(`/import/v2`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Meminta backend membuat file ekspor Excel (.xlsx) dan mengunduhnya sebagai biner blob
export async function exportExcel() {
  const res = await fetch(`${API_BASE}/export/xlsx`, {
    headers: getUserHeadersForUpload(),
  });
  if (res.status === 401) {
    expireSession();
    throw new Error('Sesi telah berakhir, silakan login kembali.');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `Export gagal: HTTP ${res.status}`);
  }
  return res.blob();
}

// Mengirim pesan atau hasil eksekusi tool pada chat NavHelper ke backend
export const sendMapAssistantMessage = (message, sessionId, toolResult = null) => apiFetch('/map-assistant', {
  method: 'POST',
  headers: { 'X-Chat-Session-Id': sessionId },
  body: JSON.stringify(toolResult ? { toolResult } : { message }),
});