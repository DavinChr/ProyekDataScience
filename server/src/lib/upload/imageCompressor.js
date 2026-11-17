/**
 * @file imageCompressor.js
 * @description Modul kompresi dan optimasi gambar menggunakan Sharp (padanan Node.js untuk Python Pillow).
 * Mengoptimalkan foto menu dan dokumen bukti inspeksi agar hemat memori & kapasitas penyimpanan HDD VPS.
 * Dilengkapi dengan fungsi pembersihan berkas lama (retensi 5 hari).
 */

const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.tiff', '.bmp']);

/**
 * Mengompresi file gambar di tempat (in-place) dengan batas resolusi dan optimasi WebP / JPEG
 *
 * @param {string} filePath - Path absolut atau relatif ke file gambar
 * @param {object} [options]
 * @param {number} [options.maxWidth=1600] - Lebar maksimal dalam pixel
 * @param {number} [options.maxHeight=1600] - Tinggi maksimal dalam pixel
 * @param {number} [options.quality=80] - Kualitas kompresi (1-100)
 * @returns {Promise<{success: boolean, originalSize: number, compressedSize: number, savings: string}>}
 */
async function compressImage(filePath, options = {}) {
  const { maxWidth = 1600, maxHeight = 1600, quality = 80 } = options;

  if (!fs.existsSync(filePath)) {
    return { success: false, reason: 'File tidak ditemukan' };
  }

  const ext = path.extname(filePath).toLowerCase();
  if (!IMAGE_EXTENSIONS.has(ext)) {
    return { success: false, reason: 'Bukan file gambar' };
  }

  const statBefore = fs.statSync(filePath);
  const originalSize = statBefore.size;

  // Jalur file sementara untuk proses kompresi
  const tempPath = `${filePath}.tmp_${Date.now()}`;

  try {
    let pipeline = sharp(filePath).rotate(); // Otomatis atur rotasi berdasarkan sensor EXIF HP

    // Resize hanya jika gambar melebihi maxWidth atau maxHeight
    pipeline = pipeline.resize({
      width: maxWidth,
      height: maxHeight,
      fit: 'inside',
      withoutEnlargement: true,
    });

    if (ext === '.png') {
      pipeline = pipeline.png({ quality, compressionLevel: 8, palette: true });
    } else if (ext === '.webp') {
      pipeline = pipeline.webp({ quality, effort: 4 });
    } else {
      pipeline = pipeline.jpeg({ quality, mozjpeg: true });
    }

    await pipeline.toFile(tempPath);

    const statAfter = fs.statSync(tempPath);
    const compressedSize = statAfter.size;

    // Jika hasil kompresi lebih kecil, timpa file asli
    if (compressedSize < originalSize) {
      fs.copyFileSync(tempPath, filePath);
    }
    fs.unlinkSync(tempPath);

    const finalSize = Math.min(originalSize, compressedSize);
    const savings = ((1 - finalSize / originalSize) * 100).toFixed(1);

    return {
      success: true,
      originalSize,
      compressedSize: finalSize,
      savings: `${savings}%`,
    };
  } catch (err) {
    if (fs.existsSync(tempPath)) {
      try { fs.unlinkSync(tempPath); } catch (_) {}
    }
    console.warn(`[imageCompressor] Peringatan: Gagal mengompresi ${filePath}:`, err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Membersihkan berkas media lama di direktori upload jika umurnya melebihi batas retensi
 *
 * @param {string} dirPath - Folder upload yang akan diperiksa
 * @param {number} [maxAgeDays=5] - Batas usia berkas dalam hari (default 5 hari)
 * @returns {{deletedCount: number, freedBytes: number}}
 */
function cleanupOldUploads(dirPath, maxAgeDays = 5) {
  if (!fs.existsSync(dirPath)) return { deletedCount: 0, freedBytes: 0 };

  const maxAgeMs = maxAgeDays * 24 * 60 * 60 * 1000;
  const now = Date.now();
  let deletedCount = 0;
  let freedBytes = 0;

  try {
    const files = fs.readdirSync(dirPath);
    for (const file of files) {
      // Abaikan file .gitkeep atau subfolder
      if (file.startsWith('.')) continue;

      const fullPath = path.join(dirPath, file);
      try {
        const stat = fs.statSync(fullPath);
        if (stat.isFile() && (now - stat.mtimeMs) > maxAgeMs) {
          freedBytes += stat.size;
          fs.unlinkSync(fullPath);
          deletedCount++;
        }
      } catch (_) {}
    }
  } catch (err) {
    console.error('[cleanupOldUploads] Error saat memindai direktori:', err.message);
  }

  return { deletedCount, freedBytes };
}

module.exports = {
  compressImage,
  cleanupOldUploads,
};
