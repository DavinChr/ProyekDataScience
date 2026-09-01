// Pemanggilan API untuk metrik analitik dashboard dan data referensi wilayah

import { apiFetch } from './apiClient';

// Mengambil statistik agregat KPI (total SPPG, sasaran, porsi, kecamatan)
export const getStats     = () => apiFetch('/stats');

// Mengambil relasi garis distribusi SPPG ke Sekolah untuk peta
export const getRelations = () => apiFetch('/relations');

// Mengambil daftar master kecamatan Kota Bandung
export const getKecamatan = () => apiFetch('/kecamatan');

// Mengambil daftar master kelurahan Kota Bandung
export const getKelurahan = () => apiFetch('/kelurahan');
