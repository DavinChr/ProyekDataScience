// dbBatchHelper.js — Utilitas pembantu untuk bulk/batch insert & upsert multi-baris PostgreSQL
// Membangun parameterized multi-row VALUES ($1, $2, ...), ($3, $4, ...) secara aman untuk mencegah SQL injection.

/**
 * Membagi array menjadi potongan-potongan (chunks) dengan ukuran tertentu.
 * @param {Array} array 
 * @param {number} size 
 * @returns {Array[]}
 */
function chunkArray(array, size = 100) {
  if (!Array.isArray(array) || array.length === 0) return [];
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

/**
 * Menghasilkan string SQL VALUES ($1, $2, ...), ($3, $4, ...) dan array parameter datar.
 * @param {Array<Array<any>>} rowsData - Array berisi array nilai tiap baris
 * @param {number} startOffset - Offset nomor parameter awal (default 1)
 * @returns {{ valuesClause: string, params: Array<any>, nextOffset: number }}
 */
function buildMultiRowValues(rowsData, startOffset = 1) {
  const params = [];
  const rowClauses = [];
  let paramIdx = startOffset;

  for (const row of rowsData) {
    const placeholders = [];
    for (const val of row) {
      placeholders.push(`$${paramIdx++}`);
      params.push(val);
    }
    rowClauses.push(`(${placeholders.join(', ')})`);
  }

  return {
    valuesClause: rowClauses.join(',\n'),
    params,
    nextOffset: paramIdx,
  };
}

module.exports = {
  chunkArray,
  buildMultiRowValues,
};
