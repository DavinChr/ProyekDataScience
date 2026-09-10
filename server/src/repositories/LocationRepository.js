// Query database untuk data referensi geografis, GIS, pasar, koperasi, kebun buruan sae, dan relasi distribusi
// Mengelola data lookup kecamatan/kelurahan, metrik KPI agregat, serta batch upsert master lokasi

const pool = require('../database/connection');
const { chunkArray, buildMultiRowValues } = require('../utils/dbBatchHelper');

// Sanitasi koordinat: kembalikan null jika di luar range valid atau bukan angka
// Mencegah numeric field overflow dari serial tanggal Excel atau nilai anomali lainnya
function sanitizeCoord(val, isLat = true) {
  if (val === null || val === undefined || val === '') return null;
  const n = parseFloat(val);
  if (isNaN(n)) return null;
  if (isLat && (n < -90 || n > 90)) return null;
  if (!isLat && (n < -180 || n > 180)) return null;
  return n;
}


// Mengambil seluruh data Kecamatan di Kota Bandung yang aktif
async function findAllKecamatan() {
  const result = await pool.query(
    'SELECT id_kecamatan, nama FROM kecamatan WHERE datedeleted IS NULL ORDER BY nama'
  );
  return result.rows;
}

// Mengambil seluruh data Kelurahan beserta relasi nama Kecamatannya
async function findAllKelurahan() {
  const result = await pool.query(`
    SELECT k.id_kelurahan, k.nama, k.id_kecamatan, kec.nama AS kecamatan_nama
    FROM kelurahan k
    LEFT JOIN kecamatan kec ON k.id_kecamatan = kec.id_kecamatan
    WHERE k.datedeleted IS NULL ORDER BY kec.nama, k.nama
  `);
  return result.rows;
}

// Mengambil seluruh data Pasar aktif beserta nama kelurahan dan kecamatannya
async function findAllPasar() {
  const result = await pool.query(`
    SELECT
      p.id_pasar, p.nama, p.alamat, p.latitude, p.longitude, p.isactive,
      p.id_kelurahan,
      kel.nama AS kelurahan_nama,
      kec.nama AS kecamatan_nama
    FROM pasar p
    LEFT JOIN kelurahan kel ON p.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    WHERE p.datedeleted IS NULL
    ORDER BY p.nama
  `);
  return result.rows;
}

// Mengambil seluruh titik kebun Buruan SAE beserta daftar komoditi/bahan baku panennya
async function findAllBuruanSae() {
  const result = await pool.query(`
    SELECT
      b.id_buruan, b.nama, b.alamat, b.latitude, b.longitude, b.isactive,
      b.id_kelurahan,
      kel.nama AS kelurahan_nama,
      kec.nama AS kecamatan_nama,
      COALESCE(
        json_agg(
          json_build_object(
            'id_bahan', bb.id_bahan,
            'nama', bb.nama,
            'jenis', bb.jenis,
            'rata2produksi', bbb.rata2produksi,
            'is_kg', bbb.is_kg
          )
        ) FILTER (WHERE bb.id_bahan IS NOT NULL),
        '[]'
      ) AS bahan_baku
    FROM buruan_sae b
    LEFT JOIN kelurahan kel ON b.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    LEFT JOIN buruan_sae_bahan_baku bbb ON b.id_buruan = bbb.id_buruan
    LEFT JOIN bahan_baku bb ON bbb.id_bahan = bb.id_bahan
    WHERE b.datedeleted IS NULL
    GROUP BY b.id_buruan, b.id_kelurahan, kel.nama, kec.nama
    ORDER BY b.nama
  `);
  return result.rows;
}

// Mengambil seluruh data Koperasi pangan aktif
async function findAllKoperasi() {
  const result = await pool.query(`
    SELECT
      k.id_koperasi, k.nama, k.alamat, k.latitude, k.longitude, k.isactive,
      k.id_kelurahan,
      kel.nama AS kelurahan_nama,
      kec.nama AS kecamatan_nama
    FROM koperasi k
    LEFT JOIN kelurahan kel ON k.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    WHERE k.datedeleted IS NULL
    ORDER BY k.nama
  `);
  return result.rows;
}

// Mengambil daftar sertifikat yang dimiliki oleh unit SPPG tertentu
async function findSertifikatBySPPGId(id) {
  const result = await pool.query(`
    SELECT s.id_sertif, s.nama
    FROM sppg_sertifikat ss
    JOIN sertifikat s ON ss.id_sertif = s.id_sertif
    WHERE ss.id_sppg = $1 AND ss.datedeleted IS NULL
  `, [id]);
  return result.rows;
}

// Mengambil ringkasan metrik KPI statistik agregat untuk dashboard utama
async function fetchStats() {
  const [sppgCount, sasaranCount, porsiTotal, kecamatanCount] = await Promise.all([
    pool.query("SELECT COUNT(*) FROM sppg WHERE isactive = TRUE AND datedeleted IS NULL"),
    pool.query("SELECT COUNT(*) FROM sasaran WHERE isactive = TRUE AND datedeleted IS NULL"),
    pool.query("SELECT COALESCE(SUM(jumlahporsi), 0) AS total FROM sasaran WHERE isactive = TRUE AND datedeleted IS NULL"),
    pool.query(`SELECT COUNT(DISTINCT kec.id_kecamatan) FROM sppg s
                LEFT JOIN kelurahan kel ON s.id_kelurahan = kel.id_kelurahan
                LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
                WHERE s.isactive = TRUE AND s.datedeleted IS NULL`),
  ]);
  return {
    totalSPPG: parseInt(sppgCount.rows[0].count),
    totalSasaran: parseInt(sasaranCount.rows[0].count),
    totalPorsi: parseInt(porsiTotal.rows[0].total),
    totalKecamatan: parseInt(kecamatanCount.rows[0].count),
  };
}

// Mengambil seluruh relasi SPPG ke Sekolah untuk visualisasi garis di peta dan analitik jarak
async function findAllRelations() {
  const result = await pool.query(`
    SELECT
      sa.id_sasaran                   AS id,
      sp.nama                         AS "namaSPPG",
      sp.nama_kepala                  AS "namaKaSPPG",
      kec_sp.nama                     AS "kecamatan",
      sp.alamat                       AS "alamatDapur",
      sp.latitude                     AS "latSPPG",
      sp.longitude                    AS "lngSPPG",
      sa.nama                         AS "namaSekolah",
      sa.alamat                       AS "alamatSekolah",
      sa.latitude                     AS "latSek",
      sa.longitude                    AS "lngSek",
      sa.jumlahporsi                  AS "jumlahSiswa",
      sa.isactive                     AS "isActive"
    FROM sasaran sa
    INNER JOIN sppg sp ON sa.id_sppg = sp.id_sppg
    LEFT JOIN kelurahan kel_sp ON sp.id_kelurahan = kel_sp.id_kelurahan
    LEFT JOIN kecamatan kec_sp ON kel_sp.id_kecamatan = kec_sp.id_kecamatan
    WHERE sa.datedeleted IS NULL
      AND sp.datedeleted IS NULL
      AND sa.latitude IS NOT NULL
      AND sa.longitude IS NOT NULL
      AND sp.latitude IS NOT NULL
      AND sp.longitude IS NOT NULL
    ORDER BY sp.nama, sa.nama
  `);
  return result.rows;
}

// Mengambil seluruh data relasi SPPG-Sekolah lengkap untuk ekspor berkas Excel
async function findRelationsForExport() {
  const result = await pool.query(`
    SELECT
      sp.nama AS "sppg_nama",
      sp.nama_yayasan AS "sppg_nama_yayasan",
      sp.alamat AS "sppg_alamat",
      sp.latitude AS "sppg_latitude",
      sp.longitude AS "sppg_longitude",
      sp.email_kepala AS "sppg_email_kepala",
      sp.nohp_kepala AS "sppg_nohp_kepala",
      kec_sp.nama AS "sppg_kecamatan",
      kel_sp.nama AS "sppg_kelurahan",
      sa.nama AS "sasaran_nama",
      sa.alamat AS "sasaran_alamat",
      sa.latitude AS "sasaran_latitude",
      sa.longitude AS "sasaran_longitude",
      kec_sa.nama AS "sasaran_kecamatan",
      kel_sa.nama AS "sasaran_kelurahan",
      sa.jumlahporsi AS "sasaran_jumlah_porsi",
      COALESCE(SUM(sa.jumlahporsi) OVER (PARTITION BY sp.id_sppg), 0) AS "sppg_total_siswa",
      TO_CHAR(sa.tanggal_pemberian, 'YYYY-MM-DD') AS "sasaran_tanggal_pemberian",
      CASE WHEN sa.isactive = FALSE THEN 'Tidak' ELSE 'Ya' END AS "sasaran_isactive"
    FROM sppg sp
    LEFT JOIN kelurahan kel_sp ON sp.id_kelurahan = kel_sp.id_kelurahan
    LEFT JOIN kecamatan kec_sp ON kel_sp.id_kecamatan = kec_sp.id_kecamatan
    LEFT JOIN sasaran sa ON sp.id_sppg = sa.id_sppg AND sa.datedeleted IS NULL
    LEFT JOIN kelurahan kel_sa ON sa.id_kelurahan = kel_sa.id_kelurahan
    LEFT JOIN kecamatan kec_sa ON kel_sa.id_kecamatan = kec_sa.id_kecamatan
    WHERE sp.datedeleted IS NULL
    ORDER BY sp.nama, sa.nama
  `);
  return result.rows;
}

// Batch upsert data Pasar di dalam transaksi client
async function upsertPasar(client, rows) {
  if (!rows.length) return { inserted: 0, updated: 0 };
  let inserted = 0, updated = 0;

  const pasarMap = new Map();
  rows.forEach(r => {
    if (!r.nama) return;
    const key = `${r.nama.trim().toLowerCase()}_${r.id_kelurahan || 0}`;
    pasarMap.set(key, r);
  });

  const uniqueRows = Array.from(pasarMap.values());
  const chunks = chunkArray(uniqueRows, 100);

  for (const chunk of chunks) {
    const rowsData = chunk.map(row => {
      const lat = row.latitude ?? row.lattitude;
      const lng = row.longitude ?? row.long ?? row.lng;
      return [
        row.id_kelurahan || null,
        row.nama,
        row.alamat || row.nama,
        sanitizeCoord(lat, true),
        sanitizeCoord(lng, false),
        true
      ];
    });

    const { valuesClause, params } = buildMultiRowValues(rowsData);

    const res = await client.query(`
      INSERT INTO pasar (id_kelurahan, nama, alamat, latitude, longitude, isactive)
      VALUES ${valuesClause}
      ON CONFLICT (LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0)) WHERE datedeleted IS NULL
      DO UPDATE SET
        latitude        = EXCLUDED.latitude,
        longitude       = EXCLUDED.longitude,
        alamat          = COALESCE(EXCLUDED.alamat, pasar.alamat),
        statuschangedat = NOW()
      RETURNING (xmax = 0) AS is_insert
    `, params);


    for (const r of res.rows) {
      if (r.is_insert) inserted++;
      else updated++;
    }
  }
  return { inserted, updated };
}

// Batch upsert data kebun Buruan SAE di dalam transaksi client
async function upsertBuruanSae(client, rows) {
  if (!rows.length) return { inserted: 0, updated: 0 };
  let inserted = 0, updated = 0;

  const bMap = new Map();
  rows.forEach(r => {
    if (!r.nama) return;
    const key = `${r.nama.trim().toLowerCase()}_${r.id_kelurahan || 0}`;
    bMap.set(key, r);
  });

  const uniqueRows = Array.from(bMap.values());
  const chunks = chunkArray(uniqueRows, 100);

  for (const chunk of chunks) {
    const rowsData = chunk.map(row => {
      const lat = row.latitude ?? row.lattitude;
      const lng = row.longitude ?? row.long ?? row.lng;
      return [
        row.id_kelurahan || null,
        row.nama,
        row.alamat || row.nama,
        lat != null && !isNaN(lat) ? parseFloat(lat) : null,
        lng != null && !isNaN(lng) ? parseFloat(lng) : null,
        true
      ];
    });

    const { valuesClause, params } = buildMultiRowValues(rowsData);

    const res = await client.query(`
      INSERT INTO buruan_sae (id_kelurahan, nama, alamat, latitude, longitude, isactive)
      VALUES ${valuesClause}
      ON CONFLICT (LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0)) WHERE datedeleted IS NULL
      DO UPDATE SET
        latitude        = EXCLUDED.latitude,
        longitude       = EXCLUDED.longitude,
        alamat          = COALESCE(EXCLUDED.alamat, buruan_sae.alamat),
        statuschangedat = NOW()
      RETURNING (xmax = 0) AS is_insert
    `, params);

    for (const r of res.rows) {
      if (r.is_insert) inserted++;
      else updated++;
    }
  }
  return { inserted, updated };
}

// Batch upsert data Koperasi di dalam transaksi client
async function upsertKoperasi(client, rows) {
  if (!rows.length) return { inserted: 0, updated: 0 };
  let inserted = 0, updated = 0;

  const kopMap = new Map();
  rows.forEach(r => {
    if (!r.nama) return;
    const key = `${r.nama.trim().toLowerCase()}_${r.id_kelurahan || 0}`;
    kopMap.set(key, r);
  });

  const uniqueRows = Array.from(kopMap.values());
  const chunks = chunkArray(uniqueRows, 100);

  for (const chunk of chunks) {
    const rowsData = chunk.map(row => {
      const lat = row.latitude ?? row.lattitude;
      const lng = row.longitude ?? row.long ?? row.lng;
      return [
        row.id_kelurahan || null,
        row.nama,
        row.alamat || row.nama,
        sanitizeCoord(lat, true),
        sanitizeCoord(lng, false),
        true
      ];
    });

    const { valuesClause, params } = buildMultiRowValues(rowsData);

    const res = await client.query(`
      INSERT INTO koperasi (id_kelurahan, nama, alamat, latitude, longitude, isactive)
      VALUES ${valuesClause}
      ON CONFLICT (LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0)) WHERE datedeleted IS NULL
      DO UPDATE SET
        latitude        = EXCLUDED.latitude,
        longitude       = EXCLUDED.longitude,
        alamat          = COALESCE(EXCLUDED.alamat, koperasi.alamat),
        statuschangedat = NOW()
      RETURNING (xmax = 0) AS is_insert
    `, params);

    for (const r of res.rows) {
      if (r.is_insert) inserted++;
      else updated++;
    }
  }
  return { inserted, updated };
}

module.exports = {
  findAllKecamatan,
  findAllKelurahan,
  findAllPasar,
  findAllBuruanSae,
  findAllKoperasi,
  findSertifikatBySPPGId,
  fetchStats,
  findAllRelations,
  findRelationsForExport,
  upsertPasar,
  upsertBuruanSae,
  upsertKoperasi,
};
