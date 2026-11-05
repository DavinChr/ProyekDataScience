// Pemroses impor untuk data sheet Distribusi
// 1. Mengekstrak SPPG unik dan melakukan upsert ke tabel sppg
// 2. Mengambil id_sppg yang dihasilkan database
// 3. Memasangkan id_sppg tersebut ke data Sasaran (Sekolah) lalu upsert ke tabel sasaran

const kelurahanHelper = require('../../../utils/kelurahanHelper');
const { chunkArray, buildMultiRowValues } = require('../../../utils/dbBatchHelper');
const { sanitizeCoord } = require('../../../utils/coordHelper');

// Sanitasi nilai integer porsi — kembalikan 0 jika null/NaN/overflow
function sanitizeInt(val) {
  if (val === null || val === undefined || val === '') return 0;
  const n = parseInt(val, 10);
  if (isNaN(n)) return 0;
  // PostgreSQL INTEGER max: 2147483647
  if (n > 2147483647 || n < 0) return 0;
  return n;
}


function parseBoolean(val) {
  if (val === null || val === undefined) return true;
  if (typeof val === 'boolean') return val;
  const str = String(val).trim().toLowerCase();
  if (str === 'tidak' || str === 'false' || str === '0' || str === 'no') return false;
  return true;
}

function parseDate(val) {
  if (!val) return null;
  if (val instanceof Date) return val;
  if (typeof val === 'number') {
    // Handle Excel serial date (e.g., 45892)
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const d = new Date(excelEpoch.getTime() + val * 86400000);
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

exports.process = async (client, rows) => {
  if (!rows || rows.length === 0) return { sppg: { inserted: 0, updated: 0 }, sasaran: { inserted: 0, updated: 0 } };

  // 1. Ekstrak SPPG unik (dikelompokkan berdasarkan nama SPPG)
  const sppgMap = new Map();
  rows.forEach(row => {
    if (!row.sppg_nama) return;
    const key = row.sppg_nama.trim().toLowerCase();
    if (!sppgMap.has(key)) {
      sppgMap.set(key, {
        nama: row.sppg_nama,
        nama_yayasan: row.sppg_nama_yayasan,
        nama_kepala: row.sppg_nama_kepala,
        alamat: row.sppg_alamat,
        latitude: row.sppg_latitude ?? row.sppg_lattitude,
        longitude: row.sppg_longitude ?? row.sppg_long ?? row.sppg_lng,
        email_kepala: row.sppg_email_kepala,
        nohp_kepala: row.sppg_nohp_kepala,
        id_kelurahan: kelurahanHelper.getIdByName(row.sppg_kelurahan)
      });
    }
  });

  const uniqueSPPG = Array.from(sppgMap.values());
  let sppgInserted = 0, sppgUpdated = 0;
  const sppgIdMap = new Map();

  // 2. Batch Upsert SPPG dalam chunk 50 data per query
  const sppgChunks = chunkArray(uniqueSPPG, 50);
  for (const chunk of sppgChunks) {
    const rowsData = chunk.map(sppg => [
      sppg.id_kelurahan || null,
      sppg.nama,
      sppg.nama_kepala || null,
      sppg.alamat || sppg.nama,
      sanitizeCoord(sppg.latitude, true),
      sanitizeCoord(sppg.longitude, false),
      true, // isactive
      sppg.nama_yayasan || null,
      sppg.email_kepala || null,
      sppg.nohp_kepala || null,
    ]);

    const { valuesClause, params } = buildMultiRowValues(rowsData);

    const res = await client.query(`
      INSERT INTO sppg (id_kelurahan, nama, nama_kepala, alamat, latitude, longitude, isactive, nama_yayasan, email_kepala, nohp_kepala)
      VALUES ${valuesClause}
      ON CONFLICT (lower(TRIM(BOTH FROM nama))) WHERE datedeleted IS NULL
      DO UPDATE SET
        id_kelurahan  = EXCLUDED.id_kelurahan,
        nama_kepala   = COALESCE(EXCLUDED.nama_kepala, sppg.nama_kepala),
        alamat        = COALESCE(EXCLUDED.alamat, sppg.alamat),
        latitude      = COALESCE(EXCLUDED.latitude, sppg.latitude),
        longitude     = COALESCE(EXCLUDED.longitude, sppg.longitude),
        nama_yayasan  = COALESCE(EXCLUDED.nama_yayasan, sppg.nama_yayasan),
        email_kepala  = COALESCE(EXCLUDED.email_kepala, sppg.email_kepala),
        nohp_kepala   = COALESCE(EXCLUDED.nohp_kepala, sppg.nohp_kepala),
        statuschangedat = NOW()
      RETURNING id_sppg, lower(TRIM(BOTH FROM nama)) AS match_key, (xmax = 0) AS is_insert
    `, params);

    for (const r of res.rows) {
      sppgIdMap.set(r.match_key, r.id_sppg);
      if (r.is_insert) sppgInserted++;
      else sppgUpdated++;
    }
  }

  // 3 & 4. Siapkan data Sasaran unik dengan menyematkan id_sppg dari dapur pemasoknya
  const sasaranMap = new Map();
  const schoolSppgTracking = new Map();
  const duplicateWarnings = [];

  rows.forEach(row => {
    if (!row.sasaran_nama || !row.sppg_nama) return;
    const schNorm = row.sasaran_nama.trim().toLowerCase();
    const sppgKey = row.sppg_nama.trim().toLowerCase();

    // Deteksi duplikasi sekolah di lintas SPPG yang berbeda
    if (schoolSppgTracking.has(schNorm)) {
      const prevSppg = schoolSppgTracking.get(schNorm);
      if (prevSppg.toLowerCase() !== sppgKey) {
        duplicateWarnings.push(`Sekolah "${row.sasaran_nama}" terdaftar di multi-SPPG ("${prevSppg}" dan "${row.sppg_nama}"). Data lama di SPPG sebelumnya tidak otomatis terhapus.`);
      }
    } else {
      schoolSppgTracking.set(schNorm, row.sppg_nama);
    }

    const id_sppg = sppgIdMap.get(sppgKey);

    if (id_sppg) {
      // Deduplikasi baris sasaran yang identik dalam batch yang sama untuk menghindari bentrok ON CONFLICT DO UPDATE
      const sasaranKey = `${id_sppg}_${schNorm}`;
      sasaranMap.set(sasaranKey, {
        id_sppg,
        nama: row.sasaran_nama,
        alamat: row.sasaran_alamat,
        latitude: row.sasaran_latitude ?? row.sasaran_lattitude,
        longitude: row.sasaran_longitude ?? row.sasaran_long ?? row.sasaran_lng,
        jumlahporsi: row.sasaran_jumlah_porsi,
        id_kelurahan: kelurahanHelper.getIdByName(row.sasaran_kelurahan),
        tanggal_pemberian: parseDate(row.sasaran_tanggal_pemberian),
        isactive: parseBoolean(row.sasaran_isactive)
      });
    }
  });

  const uniqueSasaran = Array.from(sasaranMap.values());
  let sasaranInserted = 0, sasaranUpdated = 0;

  // 5. Batch Upsert data Sasaran Sekolah dalam chunk 100 data per query
  const sasaranChunks = chunkArray(uniqueSasaran, 100);
  for (const chunk of sasaranChunks) {
    const rowsData = chunk.map(sasaran => [
      sasaran.id_kelurahan || null,
      sasaran.id_sppg,
      null, // id_lokasi
      sasaran.nama,
      sasaran.alamat || sasaran.nama,
      sanitizeCoord(sasaran.latitude, true),
      sanitizeCoord(sasaran.longitude, false),
      sanitizeInt(sasaran.jumlahporsi),
      sasaran.isactive,
      sasaran.tanggal_pemberian
    ]);

    const { valuesClause, params } = buildMultiRowValues(rowsData);

    const res = await client.query(`
      INSERT INTO sasaran (id_kelurahan, id_sppg, id_lokasi, nama, alamat, latitude, longitude, jumlahporsi, isactive, tanggal_pemberian)
      VALUES ${valuesClause}
      ON CONFLICT (lower(TRIM(BOTH FROM nama)), id_sppg) WHERE datedeleted IS NULL
      DO UPDATE SET
        id_kelurahan      = EXCLUDED.id_kelurahan,
        alamat            = COALESCE(EXCLUDED.alamat, sasaran.alamat),
        latitude          = COALESCE(EXCLUDED.latitude, sasaran.latitude),
        longitude         = COALESCE(EXCLUDED.longitude, sasaran.longitude),
        jumlahporsi       = COALESCE(EXCLUDED.jumlahporsi, sasaran.jumlahporsi),
        isactive          = EXCLUDED.isactive,
        tanggal_pemberian = COALESCE(EXCLUDED.tanggal_pemberian, sasaran.tanggal_pemberian),
        statuschangedat   = NOW()
      RETURNING (xmax = 0) AS is_insert
    `, params);

    for (const r of res.rows) {
      if (r.is_insert) sasaranInserted++;
      else sasaranUpdated++;
    }
  }

  return {
    sppg: { inserted: sppgInserted, updated: sppgUpdated },
    sasaran: { inserted: sasaranInserted, updated: sasaranUpdated },
    warnings: duplicateWarnings
  };
};
