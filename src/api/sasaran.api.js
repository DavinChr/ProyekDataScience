// Pemanggilan API untuk domain Sasaran/Sekolah penerima manfaat

import { apiFetch } from './apiClient';

// Mengambil daftar sekolah dengan filter opsional (status aktif, ID SPPG penyuplai)
export const getSasaran     = (params = {}) => {
  const qs = new URLSearchParams();
  if (params.aktif)   qs.set('aktif', params.aktif);
  if (params.id_sppg) qs.set('id_sppg', params.id_sppg);
  const query = qs.toString() ? `?${qs}` : '';
  return apiFetch(`/sasaran${query}`);
};

// Menambahkan data sekolah sasaran baru
export const createSasaran  = (data)     => apiFetch('/sasaran',      { method: 'POST',   body: JSON.stringify(data) });

// Memperbarui atribut data sekolah sasaran berdasarkan ID
export const updateSasaran  = (id, data) => apiFetch(`/sasaran/${id}`, { method: 'PUT',   body: JSON.stringify(data) });

// Menghapus data sekolah sasaran berdasarkan ID
export const deleteSasaran  = (id)       => apiFetch(`/sasaran/${id}`, { method: 'DELETE' });
