// Pemroses impor untuk data sheet Distribusi
// 1. Mengekstrak SPPG unik dan melakukan upsert ke tabel sppg
// 2. Mengambil id_sppg yang dihasilkan database
// 3. Memasangkan id_sppg tersebut ke data Sasaran (Sekolah) lalu upsert ke tabel sasaran

const kelurahanHelper = require('../../../utils/kelurahanHelper');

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
        latitude: row.sppg_latitude,
        longitude: row.sppg_longitude,
        email_kepala: row.sppg_email_kepala,
        nohp_kepala: row.sppg_nohp_kepala,
        id_kelurahan: kelurahanHelper.getIdByName(row.sppg_kelurahan)
      });
    }
  });

  const uniqueSPPG = Array.from(sppgMap.values());
  let sppgInserted = 0, sppgUpdated = 0;
  
  // 2. Upsert SPPG dan simpan pemetaan id_sppg
  const sppgIdMap = new Map();
  
  for (const sppg of uniqueSPPG) {
    const res = await client.query(`
      INSERT INTO sppg (id_kelurahan, nama, nama_kepala, alamat, latitude, longitude, isactive, nama_yayasan, email_kepala, nohp_kepala)
      VALUES ($1, $2, $3, $4, $5, $6, TRUE, $7, $8, $9)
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
      RETURNING id_sppg, (xmax = 0) AS is_insert
    `, [
      sppg.id_kelurahan || null,
      sppg.nama,
      sppg.nama_kepala || null,
      sppg.alamat || sppg.nama,
      sppg.latitude != null && !isNaN(sppg.latitude) ? sppg.latitude : null,
      sppg.longitude != null && !isNaN(sppg.longitude) ? sppg.longitude : null,
      sppg.nama_yayasan || null,
      sppg.email_kepala || null,
      sppg.nohp_kepala || null,
    ]);
    
    sppgIdMap.set(sppg.nama.trim().toLowerCase(), res.rows[0].id_sppg);
    if (res.rows[0].is_insert) sppgInserted++;
    else sppgUpdated++;
  }

  // 3 & 4. Siapkan data Sasaran dengan menyematkan id_sppg dari dapur pemasoknya
  const sasaranRows = [];
  rows.forEach(row => {
    if (!row.sasaran_nama || !row.sppg_nama) return;
    const sppgKey = row.sppg_nama.trim().toLowerCase();
    const id_sppg = sppgIdMap.get(sppgKey);
    
    if (id_sppg) {
      sasaranRows.push({
        id_sppg,
        nama: row.sasaran_nama,
        alamat: row.sasaran_alamat,
        latitude: row.sasaran_latitude,
        longitude: row.sasaran_longitude,
        jumlahporsi: row.sasaran_jumlah_porsi,
        id_kelurahan: kelurahanHelper.getIdByName(row.sasaran_kelurahan),
        tanggal_pemberian: parseDate(row.sasaran_tanggal_pemberian),
        isactive: parseBoolean(row.sasaran_isactive)
      });
    }
  });

  // 5. Upsert data Sasaran Sekolah
  let sasaranInserted = 0, sasaranUpdated = 0;
  for (const sasaran of sasaranRows) {
    const res = await client.query(`
      INSERT INTO sasaran (id_kelurahan, id_sppg, id_lokasi, nama, alamat, latitude, longitude, jumlahporsi, isactive, tanggal_pemberian)
      VALUES ($1, $2, NULL, $3, $4, $5, $6, $7, $8, $9)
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
    `, [
      sasaran.id_kelurahan || null,
      sasaran.id_sppg,
      sasaran.nama,
      sasaran.alamat || sasaran.nama,
      sasaran.latitude != null && !isNaN(sasaran.latitude) ? sasaran.latitude : null,
      sasaran.longitude != null && !isNaN(sasaran.longitude) ? sasaran.longitude : null,
      sasaran.jumlahporsi != null && !isNaN(sasaran.jumlahporsi) ? sasaran.jumlahporsi : 0,
      sasaran.isactive,
      sasaran.tanggal_pemberian
    ]);
    
    if (res.rows[0]?.is_insert) sasaranInserted++;
    else sasaranUpdated++;
  }

  return {
    sppg: { inserted: sppgInserted, updated: sppgUpdated },
    sasaran: { inserted: sasaranInserted, updated: sasaranUpdated }
  };
};
