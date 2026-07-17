const { findAllKelurahan } = require('../repositories/LocationRepository');

let kelurahanMap = new Map();

/**
 * Muat ulang data kelurahan dari DB ke memory cache.
 */
exports.refreshCache = async (client) => {
  kelurahanMap.clear();
  const res = await client.query('SELECT id_kelurahan, LOWER(TRIM(nama)) as nama_lower FROM kelurahan WHERE datedeleted IS NULL');
  res.rows.forEach(row => {
    kelurahanMap.set(row.nama_lower, row.id_kelurahan);
  });
};

/**
 * Mendapatkan id_kelurahan dari nama kelurahan.
 */
exports.getIdByName = (nama) => {
  if (!nama) return null;
  return kelurahanMap.get(nama.toString().toLowerCase().trim()) || null;
};

/**
 * Map field kelurahan menjadi id_kelurahan pada array object.
 */
exports.mapRows = (rows, kelurahanKey) => {
  return rows.map(row => {
    return {
      ...row,
      id_kelurahan: this.getIdByName(row[kelurahanKey])
    };
  });
};
