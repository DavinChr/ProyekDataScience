// api/map.api.js — Map/GIS reference data API calls
import { apiFetch } from './apiClient';
import { API_BASE, getUserHeadersForUpload } from './apiClient';

export const getPasar     = () => apiFetch('/pasar');
export const getBuruanSae = () => apiFetch('/buruan-sae');

/**
 * Import Excel file to DB (v1 — legacy multipart upload).
 * Uses FormData — cannot set Content-Type, browser sets multipart boundary.
 */
export async function importExcel(file) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE}/import/excel`, {
    method: 'POST',
    headers: getUserHeadersForUpload(),
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    const error = new Error(err.error || `HTTP ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return res.json();
}

/**
 * Import payload JSON ke DB (v2 — JSON body).
 * Frontend mem-parse Excel, lalu mengirim JSON terstruktur.
 *
 * @param {object} payload  { filename, templateVersion, distribusi[], buruanSae[], pasar[], koperasi[] }
 * @returns {Promise<object>} Server result
 */
export async function importExcelV2(payload) {
  return await apiFetch(`/import/v2`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}


/**
 * Trigger server-side Excel export and download the file.
 */
export async function exportExcel() {
  const res = await fetch(`${API_BASE}/export/xlsx`, {
    headers: getUserHeadersForUpload(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `Export gagal: HTTP ${res.status}`);
  }
  return res.blob();
}
