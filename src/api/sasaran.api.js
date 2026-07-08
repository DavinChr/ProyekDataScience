// api/sasaran.api.js — Sasaran domain API calls
import { apiFetch } from './apiClient';

export const getSasaran     = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.aktif)   qs.set('aktif', params.aktif);
  if (params.id_sppg) qs.set('id_sppg', params.id_sppg);
  const query = qs.toString() ? `?${qs}` : '';
  return apiFetch(`/sasaran${query}`);
};
export const createSasaran  = (data)     => apiFetch('/sasaran',      { method: 'POST',   body: JSON.stringify(data) });
export const updateSasaran  = (id, data) => apiFetch(`/sasaran/${id}`, { method: 'PUT',   body: JSON.stringify(data) });
export const deleteSasaran  = (id)       => apiFetch(`/sasaran/${id}`, { method: 'DELETE' });
