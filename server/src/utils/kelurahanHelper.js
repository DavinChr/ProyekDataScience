// Helper pemetaan nama kelurahan ke id_kelurahan berbasis cache memori untuk mempercepat proses impor

const { findAllKelurahan } = require('../repositories/LocationRepository');

let kelurahanMap = new Map();

// Memuat ulang data seluruh kelurahan aktif dari database ke cache memori (didukung mapping kelurahan + kecamatan)
exports.refreshCache = async (client) => {
  kelurahanMap.clear();
  const res = await client.query(`
    SELECT 
      kel.id_kelurahan, 
      LOWER(TRIM(kel.nama)) AS nama_lower,
      LOWER(TRIM(kec.nama)) AS kec_lower
    FROM kelurahan kel
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    WHERE kel.datedeleted IS NULL
  `);
  res.rows.forEach(row => {
    kelurahanMap.set(row.nama_lower, row.id_kelurahan);
    if (row.kec_lower) {
      kelurahanMap.set(`${row.nama_lower}__${row.kec_lower}`, row.id_kelurahan);
    }
  });
};

// Mengambil id_kelurahan dari string nama kelurahan & kecamatan (case-insensitive & trimmed)
exports.getIdByName = (nama, kecamatan) => {
  if (!nama) return null;
  const nKey = nama.toString().toLowerCase().trim();
  if (kecamatan) {
    const kKey = kecamatan.toString().toLowerCase().trim();
    const compositeId = kelurahanMap.get(`${nKey}__${kKey}`);
    if (compositeId) return compositeId;
  }
  return kelurahanMap.get(nKey) || null;
};

// Memetakan field nama kelurahan pada array objek menjadi id_kelurahan
exports.mapRows = (rows, kelurahanKey) => {
  return rows.map(row => {
    return {
      ...row,
      id_kelurahan: exports.getIdByName(row[kelurahanKey])
    };
  });
};
