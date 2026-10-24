// src/api/masterData.api.js — Pemanggilan API untuk master data JENIS & KOMODITAS Buruan SAE
import { apiFetch } from './apiClient';

/**
 * Mengambil daftar master jenis (kategori) aktif dari database
 * @param {string} [status='ACTIVE']
 * @returns {Promise<Array<{id: number, kode: string, nama: string, status: string}>>}
 */
export async function getMasterJenis(status = 'ACTIVE') {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiFetch(`/jenis${query}`);
}

/**
 * Mengambil daftar master komoditas panen aktif dari database
 * @param {Object} [filter]
 * @param {number|string} [filter.jenisId]
 * @param {string} [filter.jenis]
 * @param {string} [filter.status='ACTIVE']
 * @returns {Promise<Array<{id: number, kode: string, jenis_id: number, jenis: string, nama: string, status: string}>>}
 */
export async function getMasterKomoditas(filter = {}) {
  const params = new URLSearchParams();
  if (filter.jenisId) params.append('jenis_id', filter.jenisId);
  if (filter.jenis_id) params.append('jenis_id', filter.jenis_id);
  if (filter.jenis) params.append('jenis', filter.jenis);
  if (filter.status) params.append('status', filter.status);

  const qs = params.toString();
  return apiFetch(`/komoditas${qs ? `?${qs}` : ''}`);
}
