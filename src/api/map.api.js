// api/map.api.js — Map/GIS reference data API calls
import { apiFetch } from './apiClient';
import { API_BASE, getUserHeadersForUpload } from './apiClient';

export const getPasar     = () => apiFetch('/pasar');
export const getBuruanSae = () => apiFetch('/buruan-sae');

/**
 * Import Excel file to DB.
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
