// Pemroses impor untuk data sheet Koperasi (memetakan nama kelurahan dan upsert data koperasi)

const kelurahanHelper = require('../../../utils/kelurahanHelper');
const { upsertKoperasi } = require('../../../repositories/LocationRepository');

exports.process = async (client, rows) => {
  if (!rows || rows.length === 0) return { inserted: 0, updated: 0 };
  
  const mappedRows = kelurahanHelper.mapRows(rows, 'kelurahan');
  return await upsertKoperasi(client, mappedRows);
};
