/**
 * @file sppgReport.api.js
 * @description API client untuk pelaporan menu harian SPPG dan checklist kelayakan operasional BGN.
 */

import { apiFetch } from './apiClient';

/**
 * Mengambil ringkasan kelayakan dan menu hari ini untuk semua SPPG (Publik)
 */
export async function getPublicSummary() {
  return await apiFetch('/sppg/public-summary');
}

/**
 * Mengambil statistik kepatuhan pelaporan (jumlah SPPG unik melapor)
 * sesuai filter periode ('today' | 'this-month' | 'all' | 'YYYY-MM') atau tanggal ('YYYY-MM-DD')
 */
export async function getSPPGReportingStats({ period = 'today', date = null } = {}) {
  const params = new URLSearchParams();
  if (date) {
    params.set('date', date);
  } else if (period) {
    params.set('period', period);
  }
  const qs = params.toString();
  return await apiFetch(`/sppg/reporting-stats${qs ? `?${qs}` : ''}`);
}

/**
 * Mengambil checklist kelayakan operasional suatu SPPG
 */
export async function getSPPGChecklist(sppgId) {
  return await apiFetch(`/sppg/${sppgId}/checklist`);
}

/**
 * Mengambil riwayat laporan menu harian SPPG
 */
export async function getSPPGDailyReports(sppgId) {
  return await apiFetch(`/sppg/${sppgId}/daily-reports`);
}

/**
 * Mengambil seluruh riwayat laporan menu harian gabungan semua SPPG (khusus Admin & Super Admin)
 */
export async function getAllSPPGDailyReports(limit = 300) {
  return await apiFetch(`/sppg/daily-reports?limit=${limit}`);
}

/**
 * Submit laporan menu harian SPPG (Foto, Video, Porsi, Menu)
 * @param {FormData} formData
 */
export async function submitDailyReport(formData) {
  return await apiFetch('/sppg/daily-report', {
    method: 'POST',
    body: formData,
  });
}

/**
 * Upload bukti foto/video checklist kelayakan
 * @param {File} file
 */
export async function uploadChecklistMedia(file) {
  const formData = new FormData();
  formData.append('file', file);
  return await apiFetch('/sppg/upload-media', {
    method: 'POST',
    body: formData,
  });
}

/**
 * Submit / Update formulir checklist kelayakan BGN
 * @param {number} sppgId
 * @param {object} payload
 */
export async function submitChecklist(sppgId, payload) {
  return await apiFetch(`/sppg/${sppgId}/checklist`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

