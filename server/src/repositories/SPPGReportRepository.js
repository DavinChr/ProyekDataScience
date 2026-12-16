/**
 * @file SPPGReportRepository.js
 * @description Repositori query PostgreSQL untuk laporan menu harian dan checklist kelayakan operasional BGN.
 */

const pool = require('../database/connection');

class SPPGReportRepository {
  /**
   * Menyimpan atau memperbarui laporan menu harian SPPG (Upsert berdasarkan sppg_id + date)
   */
  static async upsertDailyReport({
    sppg_id,
    date,
    menu_name,
    menu_description = null,
    portions_sent = 0,
    photo_url = null,
    video_url = null,
    distribution_time = null,
    notes = null,
  }) {
    const query = `
      INSERT INTO sppg_daily_reports (
        sppg_id, date, menu_name, menu_description,
        portions_sent, photo_url, video_url, distribution_time, notes, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
      ON CONFLICT (sppg_id, date)
      DO UPDATE SET
        menu_name = EXCLUDED.menu_name,
        menu_description = COALESCE(EXCLUDED.menu_description, sppg_daily_reports.menu_description),
        portions_sent = EXCLUDED.portions_sent,
        photo_url = COALESCE(EXCLUDED.photo_url, sppg_daily_reports.photo_url),
        video_url = COALESCE(EXCLUDED.video_url, sppg_daily_reports.video_url),
        distribution_time = COALESCE(EXCLUDED.distribution_time, sppg_daily_reports.distribution_time),
        notes = COALESCE(EXCLUDED.notes, sppg_daily_reports.notes),
        updated_at = CURRENT_TIMESTAMP
      RETURNING *, TO_CHAR(date, 'YYYY-MM-DD') AS date;
    `;
    const values = [
      sppg_id,
      date,
      menu_name,
      menu_description,
      portions_sent,
      photo_url,
      video_url,
      distribution_time,
      notes,
    ];
    const { rows } = await pool.query(query, values);
    return rows[0];
  }

  /**
   * Mengambil riwayat laporan menu harian SPPG (default 30 riwayat arsip terakhir)
   */
  static async getDailyReportsBySPPG(sppg_id, limit = 30) {
    const query = `
      SELECT r.*, TO_CHAR(r.date, 'YYYY-MM-DD') AS date, s.nama AS sppg_nama
      FROM sppg_daily_reports r
      JOIN sppg s ON r.sppg_id = s.id_sppg
      WHERE r.sppg_id = $1
      ORDER BY r.date DESC, r.updated_at DESC
      LIMIT $2;
    `;
    const { rows } = await pool.query(query, [sppg_id, limit]);
    return rows;
  }

  /**
   * Ambil seluruh riwayat laporan menu harian dari semua SPPG aktif (khusus Admin / Super Admin)
   */
  static async getAllDailyReports(limit = 300) {
    const query = `
      SELECT
        r.*,
        TO_CHAR(r.date, 'YYYY-MM-DD') AS date,
        s.nama AS sppg_nama,
        s.kecamatan AS sppg_kecamatan,
        s.alamat AS sppg_alamat
      FROM sppg_daily_reports r
      JOIN sppg s ON r.sppg_id = s.id_sppg
      WHERE s.isactive = TRUE
      ORDER BY r.date DESC, r.updated_at DESC
      LIMIT $1;
    `;
    const { rows } = await pool.query(query, [limit]);
    return rows;
  }

  /**
   * Mengambil laporan menu hari ini atau tanggal tertentu untuk SPPG
   */
  static async getDailyReportByDate(sppg_id, date) {
    const query = `
      SELECT r.*, TO_CHAR(r.date, 'YYYY-MM-DD') AS date, s.nama AS sppg_nama
      FROM sppg_daily_reports r
      JOIN sppg s ON r.sppg_id = s.id_sppg
      WHERE r.sppg_id = $1 AND r.date = $2
      LIMIT 1;
    `;
    const { rows } = await pool.query(query, [sppg_id, date]);
    return rows[0] || null;
  }

  /**
   * Menyimpan atau memperbarui form checklist kelayakan operasional BGN (14 indikator)
   */
  static async upsertChecklist({
    sppg_id,
    total_score = 0,
    fulfilled_count = 0,
    total_indicators = 14,
    recommendation = 'Belum Dinilai',
    is_verified = false,
    verified_by = null,
    verified_at = null,
    checklist_data = {},
  }) {
    const query = `
      INSERT INTO sppg_operational_checklist (
        sppg_id, total_score, fulfilled_count, total_indicators,
        recommendation, is_verified, verified_by, verified_at, checklist_data, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
      ON CONFLICT (sppg_id)
      DO UPDATE SET
        total_score = EXCLUDED.total_score,
        fulfilled_count = EXCLUDED.fulfilled_count,
        total_indicators = EXCLUDED.total_indicators,
        recommendation = EXCLUDED.recommendation,
        is_verified = EXCLUDED.is_verified,
        verified_by = COALESCE(EXCLUDED.verified_by, sppg_operational_checklist.verified_by),
        verified_at = COALESCE(EXCLUDED.verified_at, sppg_operational_checklist.verified_at),
        checklist_data = EXCLUDED.checklist_data,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *, TO_CHAR(date, 'YYYY-MM-DD') AS date;
    `;
    const values = [
      sppg_id,
      total_score,
      fulfilled_count,
      total_indicators,
      recommendation,
      is_verified,
      verified_by,
      verified_at,
      JSON.stringify(checklist_data),
    ];
    const { rows } = await pool.query(query, values);
    return rows[0];
  }

  /**
   * Mengambil data checklist kelayakan suatu SPPG
   */
  static async getChecklistBySPPG(sppg_id) {
    const query = `
      SELECT c.*, s.nama AS sppg_nama
      FROM sppg_operational_checklist c
      JOIN sppg s ON c.sppg_id = s.id_sppg
      WHERE c.sppg_id = $1
      LIMIT 1;
    `;
    const { rows } = await pool.query(query, [sppg_id]);
    return rows[0] || null;
  }

  /**
   * Mengambil ringkasan checklist & menu terbaru untuk semua SPPG sekaligus (untuk peta & list)
   */
  static async getAllSPPGPublicSummary() {
    const query = `
      SELECT 
        s.id_sppg,
        s.nama AS sppg_nama,
        s.alamat,
        c.total_score,
        c.fulfilled_count,
        c.total_indicators,
        c.recommendation,
        c.is_verified,
        c.verified_by,
        c.verified_at,
        TO_CHAR(r.date, 'YYYY-MM-DD') AS latest_menu_date,
        r.updated_at AS latest_menu_updated_at,
        r.menu_name AS latest_menu_name,
        r.portions_sent AS latest_portions,
        r.photo_url AS latest_photo_url,
        r.video_url AS latest_video_url,
        r.distribution_time AS latest_distribution_time
      FROM sppg s
      LEFT JOIN sppg_operational_checklist c ON s.id_sppg = c.sppg_id
      LEFT JOIN LATERAL (
        SELECT date, menu_name, portions_sent, photo_url, video_url, distribution_time, updated_at
        FROM sppg_daily_reports
        WHERE sppg_id = s.id_sppg
        ORDER BY date DESC, updated_at DESC
        LIMIT 1
      ) r ON true
      WHERE s.isactive = TRUE;
    `;
    const { rows } = await pool.query(query);
    return rows;
  }

  /**
   * Mengambil statistik kepatuhan pelaporan berbasis SPPG unik (DISTINCT sppg_id)
   * sesuai filter periode/tanggal aktif (menggunakan zona waktu WIB / Asia/Jakarta).
   */
  static async getReportingStats({ period = 'today', date = null } = {}) {
    let periodCondition = '';
    const periodValues = [];
    let normalizedPeriod = 'today';
    let normalizedDate = null;

    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      normalizedPeriod = 'date';
      normalizedDate = date;
      periodCondition = 'AND r.date = $1::date';
      periodValues.push(date);
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(period)) {
      normalizedPeriod = 'date';
      normalizedDate = period;
      periodCondition = 'AND r.date = $1::date';
      periodValues.push(period);
    } else if (period === 'all') {
      normalizedPeriod = 'all';
      periodCondition = '';
    } else if (period === 'this-month') {
      normalizedPeriod = 'this-month';
      periodCondition = "AND TO_CHAR(r.date, 'YYYY-MM') = TO_CHAR(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM')";
    } else if (/^\d{4}-\d{2}$/.test(period)) {
      normalizedPeriod = period;
      periodCondition = "AND TO_CHAR(r.date, 'YYYY-MM') = $1";
      periodValues.push(period);
    } else {
      normalizedPeriod = 'today';
      periodCondition = "AND r.date = (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date";
    }

    const [
      totalRes,
      todayRes,
      allTimeRes,
      periodRes,
      monthsRes,
    ] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)::int AS total_sppg,
          TO_CHAR(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS today_date,
          TO_CHAR(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') AS current_month
        FROM sppg
        WHERE isactive = TRUE;
      `),
      pool.query(`
        SELECT
          COUNT(DISTINCT r.sppg_id)::int AS unique_sppg,
          COUNT(*)::int AS total_reports
        FROM sppg_daily_reports r
        JOIN sppg s ON r.sppg_id = s.id_sppg
        WHERE s.isactive = TRUE
          AND r.date = (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date;
      `),
      pool.query(`
        SELECT
          COUNT(DISTINCT r.sppg_id)::int AS unique_sppg,
          COUNT(*)::int AS total_reports
        FROM sppg_daily_reports r
        JOIN sppg s ON r.sppg_id = s.id_sppg
        WHERE s.isactive = TRUE;
      `),
      pool.query(
        `
        SELECT
          COUNT(DISTINCT r.sppg_id)::int AS unique_sppg,
          COUNT(*)::int AS total_reports,
          COALESCE(ARRAY_AGG(DISTINCT r.sppg_id), ARRAY[]::integer[]) AS reported_sppg_ids
        FROM sppg_daily_reports r
        JOIN sppg s ON r.sppg_id = s.id_sppg
        WHERE s.isactive = TRUE
          ${periodCondition};
        `,
        periodValues
      ),
      pool.query(`
        SELECT DISTINCT TO_CHAR(r.date, 'YYYY-MM') AS ym
        FROM sppg_daily_reports r
        JOIN sppg s ON r.sppg_id = s.id_sppg
        WHERE s.isactive = TRUE
        ORDER BY ym DESC;
      `),
    ]);

    const totalSppg = totalRes.rows[0]?.total_sppg || 0;
    const todayDate = totalRes.rows[0]?.today_date || new Date().toISOString().slice(0, 10);
    const currentMonth = totalRes.rows[0]?.current_month || todayDate.slice(0, 7);
    const reportedTodaySppg = todayRes.rows[0]?.unique_sppg || 0;
    const reportedAllTimeSppg = allTimeRes.rows[0]?.unique_sppg || 0;
    const reportedPeriodSppg = periodRes.rows[0]?.unique_sppg || 0;
    const totalReportsPeriod = periodRes.rows[0]?.total_reports || 0;
    const reportedSppgIds = Array.isArray(periodRes.rows[0]?.reported_sppg_ids)
      ? periodRes.rows[0].reported_sppg_ids.map((id) => Number(id))
      : [];
    const availableMonths = monthsRes.rows.map((row) => row.ym).filter(Boolean);
    const complianceRate = totalSppg > 0
      ? Math.round((reportedPeriodSppg / totalSppg) * 1000) / 10
      : 0;

    return {
      today_date: todayDate,
      current_month: currentMonth,
      active_period: normalizedPeriod,
      active_date: normalizedDate,
      total_sppg: totalSppg,
      reported_today_sppg: reportedTodaySppg,
      reported_period_sppg: reportedPeriodSppg,
      total_reports_period: totalReportsPeriod,
      reported_all_time_sppg: reportedAllTimeSppg,
      compliance_rate: complianceRate,
      available_months: availableMonths,
      reported_sppg_ids: reportedSppgIds,
    };
  }
}

module.exports = SPPGReportRepository;

