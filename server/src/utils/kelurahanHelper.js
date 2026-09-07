// Helper pemetaan nama kelurahan ke id_kelurahan berbasis cache memori untuk mempercepat proses impor

const { findAllKelurahan } = require('../repositories/LocationRepository');

let kelurahanMap = new Map();

// Memuat ulang data seluruh kelurahan aktif dari database ke cache memori
exports.refreshCache = async (client) => {
  kelurahanMap.clear();
  const res = await client.query('SELECT id_kelurahan, LOWER(TRIM(nama)) as nama_lower FROM kelurahan WHERE datedeleted IS NULL');
  res.rows.forEach(row => {
    kelurahanMap.set(row.nama_lower, row.id_kelurahan);
  });
};

// Mengambil id_kelurahan dari string nama kelurahan (case-insensitive & trimmed)
exports.getIdByName = (nama) => {
  if (!nama) return null;
  return kelurahanMap.get(nama.toString().toLowerCase().trim()) || null;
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
