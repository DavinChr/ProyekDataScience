// lib/excel/reader.js — Excel workbook reading utilities
// ─────────────────────────────────────────────────────────────────────────────
// Single-responsibility: reads raw .xlsx buffers into workbook/row objects.
// Import pipeline uses this; the export pipeline uses writer.js.
// ─────────────────────────────────────────────────────────────────────────────
const XLSX = require('xlsx');

/**
 * Parse a Buffer into an XLSX workbook object.
 * @param {Buffer} buffer  req.file.buffer
 * @returns {object}  XLSX.WorkBook
 */
function readExcelBuffer(buffer) {
  return XLSX.read(buffer, { type: 'buffer' });
}

/**
 * Convert a worksheet to an array of plain objects.
 * @param {object} ws       XLSX.WorkSheet
 * @param {*}      defval   Default value for empty cells (null by default)
 * @returns {object[]}
 */
function sheetToJson(ws, defval = null) {
  return XLSX.utils.sheet_to_json(ws, { defval });
}

/**
 * Decode the !ref range of a worksheet into a { rows, cols } count.
 * @param {object} ws
 * @returns {{ rows: number, cols: number }}
 */
function getSheetDimensions(ws) {
  if (!ws || !ws['!ref']) return { rows: 0, cols: 0 };
  const range = XLSX.utils.decode_range(ws['!ref']);
  return {
    rows: range.e.r,       // 0-indexed last row (excludes header)
    cols: range.e.c + 1,   // 1-indexed column count
  };
}

module.exports = { readExcelBuffer, sheetToJson, getSheetDimensions };
