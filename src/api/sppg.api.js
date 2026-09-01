// Pemanggilan API untuk domain SPPG (Satuan Pelayanan Pangan Gizi)

import { apiFetch } from './apiClient';

// Mengambil seluruh data SPPG dengan opsi filter status aktif
export const getSPPG       = (params = {}) => apiFetch(`/sppg${params.aktif ? `?aktif=${params.aktif}` : ''}`);

// Menambahkan data unit SPPG baru
export const createSPPG    = (data)        => apiFetch('/sppg',      { method: 'POST',   body: JSON.stringify(data) });

// Memperbarui data unit SPPG berdasarkan ID
export const updateSPPG    = (id, data)    => apiFetch(`/sppg/${id}`, { method: 'PUT',   body: JSON.stringify(data) });

// Menghapus data unit SPPG berdasarkan ID
export const deleteSPPG    = (id)          => apiFetch(`/sppg/${id}`, { method: 'DELETE' });

// Mengambil sertifikasi yang dimiliki oleh SPPG tertentu
export const getSertifikat = (id)          => apiFetch(`/sppg/${id}/sertifikat`);
