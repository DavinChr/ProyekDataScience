// Pemroses impor khusus untuk data sheet Buruan SAE
// Mengelola upsert master kebun Buruan SAE dan relasi komoditi panen (tabel bahan_baku)

const kelurahanHelper = require('../../../utils/kelurahanHelper');
const { chunkArray, buildMultiRowValues } = require('../../../utils/dbBatchHelper');

// Sanitasi koordinat: kembalikan null jika di luar range valid atau bukan angka
function sanitizeCoord(val, isLat = true) {
  if (val === null || val === undefined || val === '') return null;
  const n = parseFloat(val);
  if (isNaN(n)) return null;
  if (isLat && (n < -90 || n > 90)) return null;
  if (!isLat && (n < -180 || n > 180)) return null;
  return n;
}


exports.process = async (client, rows) => {
  if (!rows || rows.length === 0) return { inserted: 0, updated: 0, komoditi_inserted: 0 };

  // 1. Kelompokkan baris berdasarkan nama kebun Buruan SAE unik
  const masterMap = new Map();
  rows.forEach(row => {
    if (!row.nama) return;
    const key = row.nama.trim().toLowerCase();
    if (!masterMap.has(key)) {
      masterMap.set(key, {
        nama: row.nama,
        alamat: row.alamat,
        latitude: row.latitude ?? row.lattitude,
        longitude: row.longitude ?? row.long ?? row.lng,
        id_kelurahan: kelurahanHelper.getIdByName(row.kelurahan),
        komoditiList: []
      });
    }

    if (row.komoditi) {
      masterMap.get(key).komoditiList.push({
        jenis: row.jenis,
        nama: row.komoditi,
        total: row.total
      });
    }
  });

  let masterInserted = 0, masterUpdated = 0, relInserted = 0;
  const masterArray = Array.from(masterMap.values());
  const masterIdMap = new Map();

  // 2. Batch Upsert entitas utama buruan_sae dalam chunk 50
  const masterChunks = chunkArray(masterArray, 50);
  for (const chunk of masterChunks) {
    const rowsData = chunk.map(m => {
      const lat = m.latitude ?? m.lattitude;
      const lng = m.longitude ?? m.long ?? m.lng;
      return [
        m.id_kelurahan || null,
        m.nama,
        m.alamat || m.nama,
        sanitizeCoord(lat, true),
        sanitizeCoord(lng, false),
        true // isactive
      ];
    });

    const { valuesClause, params } = buildMultiRowValues(rowsData);

    const res = await client.query(`
      INSERT INTO buruan_sae (id_kelurahan, nama, alamat, latitude, longitude, isactive)
      VALUES ${valuesClause}
      ON CONFLICT (lower(TRIM(BOTH FROM nama)), COALESCE(id_kelurahan, 0)) WHERE datedeleted IS NULL
      DO UPDATE SET
        alamat          = COALESCE(EXCLUDED.alamat, buruan_sae.alamat),
        latitude        = COALESCE(EXCLUDED.latitude, buruan_sae.latitude),
        longitude       = COALESCE(EXCLUDED.longitude, buruan_sae.longitude),
        statuschangedat = NOW()
      RETURNING id_buruan, lower(TRIM(BOTH FROM nama)) AS match_key, (xmax = 0) AS is_insert
    `, params);

    for (const r of res.rows) {
      masterIdMap.set(r.match_key, r.id_buruan);
      if (r.is_insert) masterInserted++;
      else masterUpdated++;
    }
  }

  // 3. Bersihkan relasi komoditi lama secara batch untuk semua id_buruan yang diproses
  const allBuruanIds = Array.from(masterIdMap.values());
  if (allBuruanIds.length > 0) {
    await client.query('DELETE FROM buruan_sae_bahan_baku WHERE id_buruan = ANY($1::int[])', [allBuruanIds]);
  }

  // 4. In-Memory Pre-fetching tabel bahan_baku (1 kali query)
  const existingBahanRes = await client.query('SELECT id_bahan, LOWER(TRIM(nama)) as nama_key, jenis FROM bahan_baku');
  const bahanMap = new Map();
  existingBahanRes.rows.forEach(r => bahanMap.set(r.nama_key, { id_bahan: r.id_bahan, jenis: r.jenis }));

  // Ekstrak komoditi baru yang belum terdaftar di database
  const newBahanMap = new Map();
  for (const master of masterArray) {
    for (const komo of master.komoditiList) {
      if (!komo.nama) continue;
      const kKey = komo.nama.trim().toLowerCase();
      if (!bahanMap.has(kKey) && !newBahanMap.has(kKey)) {
        newBahanMap.set(kKey, { nama: komo.nama.trim(), jenis: komo.jenis ? komo.jenis.trim() : null });
      }
    }
  }

  // Batch insert untuk komoditi bahan_baku baru
  const newBahanArray = Array.from(newBahanMap.values());
  if (newBahanArray.length > 0) {
    const bahanChunks = chunkArray(newBahanArray, 100);
    for (const chunk of bahanChunks) {
      const rowsData = chunk.map(b => [b.nama, b.jenis]);
      const { valuesClause, params } = buildMultiRowValues(rowsData);
      const res = await client.query(`
        INSERT INTO bahan_baku (nama, jenis)
        VALUES ${valuesClause}
        RETURNING id_bahan, LOWER(TRIM(nama)) as nama_key
      `, params);
      for (const r of res.rows) {
        bahanMap.set(r.nama_key, { id_bahan: r.id_bahan });
      }
    }
  }

  // 5. Batch Insert ke relasi buruan_sae_bahan_baku
  const relMap = new Map();
  for (const master of masterArray) {
    const id_buruan = masterIdMap.get(master.nama.trim().toLowerCase());
    if (!id_buruan) continue;

    for (const komo of master.komoditiList) {
      if (!komo.nama) continue;
      const kKey = komo.nama.trim().toLowerCase();
      const bahan = bahanMap.get(kKey);
      if (bahan?.id_bahan) {
        const relKey = `${id_buruan}_${bahan.id_bahan}`;
        const total = komo.total != null && !isNaN(komo.total) ? parseFloat(komo.total) : 0;
        relMap.set(relKey, [id_buruan, bahan.id_bahan, total, true]);
      }
    }
  }

  const allRelations = Array.from(relMap.values());
  if (allRelations.length > 0) {
    const relChunks = chunkArray(allRelations, 100);
    for (const chunk of relChunks) {
      const { valuesClause, params } = buildMultiRowValues(chunk);
      const res = await client.query(`
        INSERT INTO buruan_sae_bahan_baku (id_buruan, id_bahan, rata2produksi, is_kg)
        VALUES ${valuesClause}
        ON CONFLICT (id_buruan, id_bahan) DO UPDATE SET
          rata2produksi = EXCLUDED.rata2produksi
      `, params);
      relInserted += res.rowCount;
    }
  }

  return { inserted: masterInserted, updated: masterUpdated, komoditi_inserted: relInserted };
};
