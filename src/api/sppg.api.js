// api/sppg.api.js — SPPG domain API calls
import { apiFetch } from './apiClient';

export const getSPPG       = (params = {}) => apiFetch(`/sppg${params.aktif ? `?aktif=${params.aktif}` : ''}`);
export const createSPPG    = (data)        => apiFetch('/sppg',      { method: 'POST',   body: JSON.stringify(data) });
export const updateSPPG    = (id, data)    => apiFetch(`/sppg/${id}`, { method: 'PUT',   body: JSON.stringify(data) });
export const deleteSPPG    = (id)          => apiFetch(`/sppg/${id}`, { method: 'DELETE' });
export const getSertifikat = (id)          => apiFetch(`/sppg/${id}/sertifikat`);
