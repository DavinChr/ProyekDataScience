// Pemroses impor khusus untuk data sheet Buruan SAE
// Mengelola upsert master kebun Buruan SAE dan relasi komoditi panen (tabel bahan_baku)
// Pengecekan duplikat berbasis komposit: Nama + Alamat/RW + Kelurahan + Kecamatan agar nama kelompok sama di lokasi berbeda tetap tersimpan mandiri

const kelurahanHelper = require('../../../utils/kelurahanHelper');
const { chunkArray, buildMultiRowValues } = require('../../../utils/dbBatchHelper');
const { sanitizeCoord } = require('../../../utils/coordHelper');

const norm = (s) => (s || '').toString().trim().toLowerCase();

exports.process = async (client, rows) => {
  if (!rows || rows.length === 0) return { inserted: 0, updated: 0, komoditi_inserted: 0 };

  // 1. Kelompokkan baris berdasarkan entitas Buruan SAE unik (Nama + Alamat/RW + Kelurahan + Kecamatan)
  const masterMap = new Map();
  rows.forEach(row => {
    if (!row.nama) return;
    const n = norm(row.nama);
    const a = norm(row.alamat);
    const kel = norm(row.kelurahan);
    const kec = norm(row.kecamatan);
    const groupKey = `${n}:::${a}:::${kel}:::${kec}`;

    if (!masterMap.has(groupKey)) {
      masterMap.set(groupKey, {
        groupKey,
        nama: row.nama.trim(),
        alamat: row.alamat ? row.alamat.trim() : null,
        latitude: row.latitude ?? row.lattitude,
        longitude: row.longitude ?? row.long ?? row.lng,
        id_kelurahan: kelurahanHelper.getIdByName(row.kelurahan, row.kecamatan),
        kelurahan: row.kelurahan,
        kecamatan: row.kecamatan,
        komoditiList: []
      });
    }

    if (row.komoditi) {
      masterMap.get(groupKey).komoditiList.push({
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
        m.alamat ? m.alamat.trim() : null,
        sanitizeCoord(lat, true),
        sanitizeCoord(lng, false),
        true // isactive
      ];
    });

    const { valuesClause, params } = buildMultiRowValues(rowsData);

    const res = await client.query(`
      INSERT INTO buruan_sae (id_kelurahan, nama, alamat, latitude, longitude, isactive)
      VALUES ${valuesClause}
      ON CONFLICT (LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0), LOWER(TRIM(COALESCE(alamat, '')))) WHERE datedeleted IS NULL
      DO UPDATE SET
        latitude        = COALESCE(EXCLUDED.latitude, buruan_sae.latitude),
        longitude       = COALESCE(EXCLUDED.longitude, buruan_sae.longitude),
        statuschangedat = NOW()
      RETURNING id_buruan,
                LOWER(TRIM(nama)) AS r_nama,
                COALESCE(id_kelurahan, 0) AS r_kel,
                LOWER(TRIM(COALESCE(alamat, ''))) AS r_alamat,
                (xmax = 0) AS is_insert
    `, params);

    for (const r of res.rows) {
      const entityKey = `${r.r_nama}:::${r.r_kel}:::${r.r_alamat}`;
      masterIdMap.set(entityKey, r.id_buruan);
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
    const mNama = norm(master.nama);
    const mKel = master.id_kelurahan || 0;
    const mAlamat = norm(master.alamat);
    const entityKey = `${mNama}:::${mKel}:::${mAlamat}`;
    const id_buruan = masterIdMap.get(entityKey);
    if (!id_buruan) continue;

    for (const komo of master.komoditiList) {
      if (!komo.nama) continue;
      const kKey = komo.nama.trim().toLowerCase();
      const bahan = bahanMap.get(kKey);
      if (bahan?.id_bahan) {
        const relKey = `${id_buruan}_${bahan.id_bahan}`;
        const totalParsed = komo.total != null ? parseFloat(String(komo.total).replace(',', '.')) : 0;
        const total = isNaN(totalParsed) ? 0 : totalParsed;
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
