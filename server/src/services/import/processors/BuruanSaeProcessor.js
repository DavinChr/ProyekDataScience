// Pemroses impor khusus untuk data sheet Buruan SAE
// Mengelola upsert master kebun Buruan SAE dan relasi komoditi panen (tabel bahan_baku)

const kelurahanHelper = require('../../../utils/kelurahanHelper');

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
        latitude: row.latitude,
        longitude: row.longitude,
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

  for (const master of masterArray) {
    // 2. Upsert entitas utama buruan_sae
    const resMaster = await client.query(`
      INSERT INTO buruan_sae (id_kelurahan, nama, alamat, latitude, longitude, isactive)
      VALUES ($1, $2, $3, $4, $5, TRUE)
      ON CONFLICT (lower(TRIM(BOTH FROM nama)), COALESCE(id_kelurahan, 0)) WHERE datedeleted IS NULL
      DO UPDATE SET
        alamat    = COALESCE(EXCLUDED.alamat, buruan_sae.alamat),
        latitude  = COALESCE(EXCLUDED.latitude, buruan_sae.latitude),
        longitude = COALESCE(EXCLUDED.longitude, buruan_sae.longitude),
        statuschangedat = NOW()
      RETURNING id_buruan, (xmax = 0) AS is_insert
    `, [
      master.id_kelurahan || null,
      master.nama,
      master.alamat || master.nama,
      master.latitude != null && !isNaN(master.latitude) ? master.latitude : null,
      master.longitude != null && !isNaN(master.longitude) ? master.longitude : null,
    ]);

    const id_buruan = resMaster.rows[0].id_buruan;
    if (resMaster.rows[0].is_insert) masterInserted++;
    else masterUpdated++;

    // Bersihkan relasi komoditi lama sebelum mengisi data baru
    await client.query('DELETE FROM buruan_sae_bahan_baku WHERE id_buruan = $1', [id_buruan]);

    // 3 & 4. Simpan komoditi ke bahan_baku dan tautkan ke kebun di buruan_sae_bahan_baku
    for (const komo of master.komoditiList) {
      if (!komo.nama) continue;
      
      let id_bahan;
      const checkBahan = await client.query('SELECT id_bahan FROM bahan_baku WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) LIMIT 1', [komo.nama]);
      
      if (checkBahan.rows.length > 0) {
        id_bahan = checkBahan.rows[0].id_bahan;
        if (komo.jenis) {
          await client.query('UPDATE bahan_baku SET jenis = $1 WHERE id_bahan = $2', [komo.jenis.trim(), id_bahan]);
        }
      } else {
        const insertBahan = await client.query(`
          INSERT INTO bahan_baku (nama, jenis)
          VALUES ($1, $2)
          RETURNING id_bahan
        `, [komo.nama.trim(), komo.jenis ? komo.jenis.trim() : null]);
        id_bahan = insertBahan.rows[0].id_bahan;
      }
      
      const total = komo.total != null && !isNaN(komo.total) ? parseFloat(komo.total) : 0;
      
      await client.query(`
        INSERT INTO buruan_sae_bahan_baku (id_buruan, id_bahan, rata2produksi, is_kg)
        VALUES ($1, $2, $3, TRUE)
        ON CONFLICT (id_buruan, id_bahan) DO UPDATE SET
          rata2produksi = EXCLUDED.rata2produksi
      `, [id_buruan, id_bahan, total]);
      
      relInserted++;
    }
  }

  return { inserted: masterInserted, updated: masterUpdated, komoditi_inserted: relInserted };
};
