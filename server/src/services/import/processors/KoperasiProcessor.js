const kelurahanHelper = require('../../../utils/kelurahanHelper');
const { upsertKoperasi } = require('../../../repositories/LocationRepository');

/**
 * Memproses sheet Koperasi
 */
exports.process = async (client, rows) => {
  if (!rows || rows.length === 0) return { inserted: 0, updated: 0 };
  
  const mappedRows = kelurahanHelper.mapRows(rows, 'kelurahan');
  return await upsertKoperasi(client, mappedRows);
};
