// api/dashboard.api.js — Dashboard & analytics API calls
import { apiFetch } from './apiClient';

export const getStats     = () => apiFetch('/stats');
export const getRelations = () => apiFetch('/relations');
export const getKecamatan = () => apiFetch('/kecamatan');
export const getKelurahan = () => apiFetch('/kelurahan');
