// Validator berkas unggahan Excel (.xlsx)
// Memvalidasi keberadaan file, magic bytes biner ZIP/OOXML, serta batas jumlah baris dan kolom (mencegah DoS)

const { MAX_SHEETS, MAX_ROWS_PER_SHEET, MAX_COLS_PER_SHEET } = require('../config/import');

// Magic bytes header format OOXML / ZIP: PK\x03\x04
const XLSX_MAGIC = [0x50, 0x4b, 0x03, 0x04];

// Memvalidasi apakah file terlampir di dalam request
function validateFilePresent(file) {
  if (!file) return 'File tidak ditemukan dalam request';
  return null;
}

// Memvalidasi magic bytes berkas buffer untuk memastikan file benar-benar biner XLSX asli
function validateXlsxMagicBytes(buffer) {
  if (!buffer || buffer.length < 4) {
    return 'File terlalu kecil atau kosong';
  }
  for (let i = 0; i < XLSX_MAGIC.length; i++) {
    if (buffer[i] !== XLSX_MAGIC[i]) {
      return 'File bukan XLSX valid — magic bytes tidak cocok (kemungkinan file rusak atau dimanipulasi)';
    }
  }
  return null;
}

// Memvalidasi batas dekompresi arsip ZIP/XLSX untuk mencegah Zip Bomb / Decompression Bomb DoS
function validateZipDecompressionLimit(buffer, {
  maxUncompressedSize = 50 * 1024 * 1024, // 50 MB
  maxEntries = 500,
  maxRatio = 40
} = {}) {
  if (!buffer || buffer.length < 22) {
    return 'File terlalu kecil atau bukan arsip ZIP/XLSX valid';
  }

  // Cari End of Central Directory (EOCD) dari akhir buffer (maksimal 65KB dari akhir)
  let eocdOffset = -1;
  const minOffset = Math.max(0, buffer.length - 65557);
  for (let i = buffer.length - 22; i >= minOffset; i--) {
    if (buffer[i] === 0x50 && buffer[i + 1] === 0x4b && buffer[i + 2] === 0x05 && buffer[i + 3] === 0x06) {
      eocdOffset = i;
      break;
    }
  }

  let totalUncompressedSize = 0;
  let entryCount = 0;

  if (eocdOffset !== -1) {
    const cdCount = buffer.readUInt16LE(eocdOffset + 10);
    const cdSize = buffer.readUInt32LE(eocdOffset + 12);
    const cdOffset = buffer.readUInt32LE(eocdOffset + 16);

    if (cdCount > maxEntries) {
      return `Arsip file berisi terlalu banyak berkas internal (${cdCount} > ${maxEntries}), potensi zip bomb`;
    }

    if (cdOffset + cdSize <= buffer.length) {
      let cur = cdOffset;
      while (cur + 46 <= cdOffset + cdSize && entryCount < cdCount) {
        if (buffer[cur] === 0x50 && buffer[cur + 1] === 0x4b && buffer[cur + 2] === 0x01 && buffer[cur + 3] === 0x02) {
          const uncompSize = buffer.readUInt32LE(cur + 24);
          const nameLen = buffer.readUInt16LE(cur + 28);
          const extraLen = buffer.readUInt16LE(cur + 30);
          const commentLen = buffer.readUInt16LE(cur + 32);

          totalUncompressedSize += uncompSize;
          entryCount++;

          if (totalUncompressedSize > maxUncompressedSize) {
            return `Ukuran dekompresi berkas terlalu besar (${(totalUncompressedSize / 1024 / 1024).toFixed(1)} MB > ${(maxUncompressedSize / 1024 / 1024).toFixed(1)} MB), potensi resource exhaustion`;
          }

          cur += 46 + nameLen + extraLen + commentLen;
        } else {
          break;
        }
      }
    }
  } else {
    // Fallback scan jika EOCD tidak ditemukan di standar offset: scan seluruh PK\x01\x02
    let idx = 0;
    while ((idx = buffer.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]), idx)) !== -1) {
      if (idx + 46 > buffer.length) break;
      const uncompSize = buffer.readUInt32LE(idx + 24);
      totalUncompressedSize += uncompSize;
      entryCount++;

      if (entryCount > maxEntries) {
        return `Arsip file berisi terlalu banyak berkas internal (${entryCount} > ${maxEntries}), potensi zip bomb`;
      }
      if (totalUncompressedSize > maxUncompressedSize) {
        return `Ukuran dekompresi berkas terlalu besar (${(totalUncompressedSize / 1024 / 1024).toFixed(1)} MB > ${(maxUncompressedSize / 1024 / 1024).toFixed(1)} MB), potensi resource exhaustion`;
      }
      idx += 46;
    }
  }

  // Cek rasio kompresi jika ukuran uncompressed melebihi 10MB
  if (totalUncompressedSize > 10 * 1024 * 1024) {
    const ratio = totalUncompressedSize / Math.max(buffer.length, 1);
    if (ratio > maxRatio) {
      return `Rasio kompresi berkas terlalu tinggi (${ratio.toFixed(1)}:1 > ${maxRatio}:1), terindikasi zip bomb`;
    }
  }

  return null;
}

// Memvalidasi batasan dimensi struktur lembar kerja (jumlah sheet, baris, dan kolom)
function validateWorkbookShape(workbook) {
  const sheetNames = workbook?.SheetNames || [];

  if (sheetNames.length > MAX_SHEETS) {
    return `Workbook memiliki terlalu banyak sheet (${sheetNames.length}). Maksimum: ${MAX_SHEETS}`;
  }

  for (const sheetName of sheetNames) {
    const ws = workbook?.Sheets?.[sheetName];
    if (!ws) continue;

    const rowCount = ws.rowCount || 0;
    const colCount = ws.columnCount || 0;

    if (rowCount > MAX_ROWS_PER_SHEET) {
      return `Sheet "${sheetName}" melebihi batas maksimum baris (${rowCount} > ${MAX_ROWS_PER_SHEET})`;
    }
    if (colCount > MAX_COLS_PER_SHEET) {
      return `Sheet "${sheetName}" melebihi batas maksimum kolom (${colCount} > ${MAX_COLS_PER_SHEET})`;
    }
  }

  return null;
}

module.exports = {
  validateFilePresent,
  validateXlsxMagicBytes,
  validateZipDecompressionLimit,
  validateWorkbookShape,
};
