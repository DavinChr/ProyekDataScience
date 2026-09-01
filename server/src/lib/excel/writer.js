// Re-export fungsi generator workbook Excel agar modul pemanggil memiliki jalur impor yang stabil

const { generateExcel } = require('./excel');

module.exports = { generateExcel };
