// lib/excel/writer.js — Excel workbook writing utilities
// ─────────────────────────────────────────────────────────────────────────────
// Thin adapter re-exporting generateExcel from the existing excel.js engine.
// Keeps the export pipeline behind a stable import path, allowing the
// underlying implementation to evolve without touching callers.
// ─────────────────────────────────────────────────────────────────────────────
const { generateExcel } = require('./excel');

module.exports = { generateExcel };
