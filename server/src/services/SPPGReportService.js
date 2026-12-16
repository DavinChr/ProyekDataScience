/**
 * @file SPPGReportService.js
 * @description Layanan bisnis untuk manajemen pelaporan menu harian SPPG dan penilaian checklist kelayakan BGN.
 */

const SPPGReportRepository = require('../repositories/SPPGReportRepository');

class SPPGReportService {
  /**
   * Cek apakah suatu tanggal merupakan hari operasional sekolah (Senin - Jumat)
   */
  static isOperationalDay(dateStr) {
    const d = new Date(dateStr);
    const day = d.getUTCDay();
    // 0 = Minggu, 6 = Sabtu
    return day !== 0 && day !== 6;
  }

  /**
   * Submit Laporan Menu Harian SPPG
   */
  static async submitDailyReport(data) {
    const { sppg_id, date, menu_name, portions_sent } = data;

    if (!sppg_id) {
      throw new Error('ID SPPG wajib diisi.');
    }
    if (!date) {
      throw new Error('Tanggal distribusi wajib diisi.');
    }
    if (!menu_name || menu_name.trim().length === 0) {
      throw new Error('Nama menu makanan wajib diisi.');
    }

    // Validasi hari kerja (Senin - Jumat)
    if (!this.isOperationalDay(date)) {
      throw new Error('Pelaporan menu MBG hanya berlaku pada hari sekolah aktif (Senin s/d Jumat).');
    }

    const portions = parseInt(portions_sent, 10);
    if (isNaN(portions) || portions <= 0) {
      throw new Error('Jumlah porsi terdistribusi harus berupa angka lebih besar dari 0.');
    }

    return await SPPGReportRepository.upsertDailyReport({
      ...data,
      portions_sent: portions,
    });
  }

  /**
   * Ambil riwayat laporan SPPG (default 30 riwayat arsip terakhir)
   */
  static async getDailyReports(sppg_id, limit = 30) {
    return await SPPGReportRepository.getDailyReportsBySPPG(sppg_id, limit);
  }

  /**
   * Hitung Skor Otomatis Form Checklist BGN (14 Indikator)
   */
  static calculateBGNScore(checklist) {
    let score = 0;
    let fulfilledCount = 0;

    // 1. Legalitas Dokumen (12%)
    let ind1 = 0;
    if (checklist.slhs_ada) ind1 += 6;
    if (checklist.halal_ada) ind1 += 6;
    if (ind1 > 0) fulfilledCount++;
    score += ind1;

    // 2. Staff di SPPG (5%)
    let ind2 = 0;
    if (checklist.staff_kepala_ada) ind2 += 2;
    if (checklist.staff_gizi === 'gizi') ind2 += 2;
    else if (checklist.staff_gizi === 'tekpang') ind2 += 1;
    if (checklist.staff_keuangan_ada) ind2 += 1;
    if (ind2 > 0) fulfilledCount++;
    score += ind2;

    // 3. Chef (6%)
    let ind3 = 0;
    if (checklist.chef_hadir) ind3 += 3;
    if (checklist.chef_paklaring) ind3 += 3;
    if (ind3 > 0) fulfilledCount++;
    score += ind3;

    // 4. Sumber Air Minum (7%)
    let ind4 = 0;
    if (checklist.air_minum === 'ro') ind4 = 7;
    else if (checklist.air_minum === 'galon') ind4 = 6;
    else if (checklist.air_minum === 'pdam') ind4 = 4;
    if (ind4 > 0) fulfilledCount++;
    score += ind4;

    // 5. Sumber Air Masak (9%)
    let ind5 = 0;
    if (checklist.air_masak === 'ro') ind5 = 9;
    else if (checklist.air_masak === 'galon') ind5 = 8;
    else if (checklist.air_masak === 'pdam') ind5 = 6;
    else if (checklist.air_masak === 'sumur') ind5 = 2;
    if (ind5 > 0) fulfilledCount++;
    score += ind5;

    // 6. Rantai Dingin (11%)
    let ind6 = 0;
    if (checklist.chiller_suhu_ok) ind6 += 5; // <= 5°C
    else if (checklist.chiller_ada) ind6 += 3;
    if (checklist.freezer_suhu_ok) ind6 += 6; // <= -18°C
    else if (checklist.freezer_ada) ind6 += 3;
    if (ind6 > 0) fulfilledCount++;
    score += ind6;

    // 7. Kompor (4%)
    let ind7 = 0;
    if (checklist.kompor_high_pressure_rasio_ok) ind7 = 4;
    else if (checklist.kompor_ada_high_pressure) ind7 = 2;
    else if (checklist.kompor_low_pressure_ok) ind7 = 1;
    if (ind7 > 0) fulfilledCount++;
    score += ind7;

    // 8. Sanitasi Dasar (12%)
    let ind8 = 0;
    const wastafelCount = parseInt(checklist.wastafel_lokasi_count || 0, 10);
    ind8 += Math.min(5, wastafelCount) * 1.2; // maks 6%
    if (checklist.ipal_berfungsi) ind8 += 4;
    if (checklist.grease_trap_berfungsi) ind8 += 2;
    if (ind8 > 0) fulfilledCount++;
    score += ind8;

    // 9. APAR (5%)
    let ind9 = 0;
    if (checklist.apar_tersedia_aktif) ind9 = 5;
    if (ind9 > 0) fulfilledCount++;
    score += ind9;

    // 10. Label Ompreng (3%)
    let ind10 = 0;
    if (checklist.label_batas_waktu) ind10 += 1.5;
    if (checklist.label_larangan_bawa_pulang) ind10 += 1.5;
    if (ind10 > 0) fulfilledCount++;
    score += ind10;

    // 11. Jenis & Luasan SPPG (7%)
    let ind11 = 0;
    if (checklist.luas_sesuai_pm) ind11 = 7;
    else if (checklist.luas_bawah_standar) ind11 = 3;
    if (ind11 > 0) fulfilledCount++;
    score += ind11;

    // 12. Gudang Kering & Basah (8%)
    let ind12 = 0;
    if (checklist.rak_stainless) ind12 += 2;
    else if (checklist.rak_besi_plastik) ind12 += 1.75;
    if (checklist.palet_stainless) ind12 += 2;
    else if (checklist.palet_besi_plastik) ind12 += 1.75;
    if (checklist.gudang_kering_basah_pisah) ind12 += 4;
    if (ind12 > 0) fulfilledCount++;
    score += Math.min(8, ind12);

    // 13. Video Alur Produksi (8%)
    let ind13 = 0;
    if (checklist.video_alur_tanpa_sekat_bocor) ind13 = 8;
    else if (checklist.video_alur_ada_catatan) ind13 = 6;
    else if (checklist.video_alur_url) ind13 = 4;
    if (ind13 > 0) fulfilledCount++;
    score += ind13;

    // 14. CCTV & Speedtest (3%)
    let ind14 = 0;
    if (checklist.cctv_semua_titik_kritis) ind14 += 1.5;
    if (checklist.speedtest_ada) ind14 += 1.5;
    if (ind14 > 0) fulfilledCount++;
    score += ind14;

    const totalScore = Math.min(100, Math.round(score * 100) / 100);

    let recommendation = 'Tidak Layak Dilanjutkan';
    if (totalScore >= 80) {
      recommendation = 'Layak Dilanjutkan';
    } else if (totalScore >= 60) {
      recommendation = 'Layak Dilanjutkan dengan Perbaikan';
    }

    return {
      total_score: totalScore,
      fulfilled_count: fulfilledCount,
      total_indicators: 14,
      recommendation,
    };
  }

  /**
   * Submit / Update Form Checklist Kelayakan Operasional
   */
  static async submitChecklist(sppg_id, checklistData, verifierInfo = {}) {
    if (!sppg_id) {
      throw new Error('ID SPPG wajib ditentukan.');
    }

    const { total_score, fulfilled_count, total_indicators, recommendation } =
      this.calculateBGNScore(checklistData);

    const isVerified = Boolean(verifierInfo.is_verified);
    const verifiedBy = verifierInfo.verified_by || null;
    const verifiedAt = isVerified ? (verifierInfo.verified_at || new Date().toISOString().slice(0, 10)) : null;

    return await SPPGReportRepository.upsertChecklist({
      sppg_id,
      total_score,
      fulfilled_count,
      total_indicators,
      recommendation,
      is_verified: isVerified,
      verified_by: verifiedBy,
      verified_at: verifiedAt,
      checklist_data: checklistData,
    });
  }

  /**
   * Ambil data checklist SPPG
   */
  static async getChecklist(sppg_id) {
    return await SPPGReportRepository.getChecklistBySPPG(sppg_id);
  }

  /**
   * Ambil ringkasan publik kelayakan & menu semua SPPG
   */
  static async getPublicSummary() {
    return await SPPGReportRepository.getAllSPPGPublicSummary();
  }

  /**
   * Ambil statistik jumlah SPPG unik yang sudah melapor berdasarkan periode/tanggal
   */
  static async getReportingStats(filters = {}) {
    return await SPPGReportRepository.getReportingStats(filters);
  }

  /**
   * Ambil seluruh laporan menu harian lintas SPPG (untuk Admin / Super Admin)
   */
  static async getAllDailyReports(limit = 300) {
    return await SPPGReportRepository.getAllDailyReports(limit);
  }
}

module.exports = SPPGReportService;

