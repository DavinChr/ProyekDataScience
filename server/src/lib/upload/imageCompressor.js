/**
 * @file imageCompressor.js
 * @description Modul kompresi dan optimasi gambar menggunakan Sharp (padanan Node.js untuk Python Pillow).
 * Mengoptimalkan foto menu dan dokumen bukti inspeksi agar hemat memori & kapasitas penyimpanan HDD VPS.
 * Foto disimpan secara permanen dengan rasio kompresi tinggi (WebP / MozJPEG 1280px ~60-120KB per foto).
 */

const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.tiff', '.bmp']);

/**
 * Mengompresi file gambar di tempat (in-place) dengan batas resolusi dan optimasi WebP / JPEG.
 * Menghasilkan ukuran file minimal (~60-120 KB) dengan kualitas visual tajam untuk arsip permanen.
 *
 * @param {string} filePath - Path absolut atau relatif ke file gambar
 * @param {object} [options]
 * @param {number} [options.maxWidth=1280] - Lebar maksimal dalam pixel
 * @param {number} [options.maxHeight=1280] - Tinggi maksimal dalam pixel
 * @param {number} [options.quality=75] - Kualitas kompresi (1-100)
 * @returns {Promise<{success: boolean, originalSize: number, compressedSize: number, savings: string}>}
 */
async function compressImage(filePath, options = {}) {
  const { maxWidth = 1280, maxHeight = 1280, quality = 75 } = options;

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

    // Resize efisien (1280px) untuk memangkas jutaan pixel kamera smartphone menjadi sangat ringkas
    pipeline = pipeline.resize({
      width: maxWidth,
      height: maxHeight,
      fit: 'inside',
      withoutEnlargement: true,
    });

    if (ext === '.png') {
      pipeline = pipeline.png({ quality, compressionLevel: 9, palette: true });
    } else if (ext === '.webp') {
      pipeline = pipeline.webp({ quality, effort: 5 });
    } else {
      pipeline = pipeline.jpeg({ quality, mozjpeg: true, progressive: true });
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
 * Utilitas pembersihan berkas lama (opsional / manual).
 * CATATAN KEBIJAKAN TERBARU: Sesuai instruksi, foto disimpan permanen (tidak lagi dihapus otomatis per 5 hari).
 * Fungsi ini dipertahankan hanya jika pembersihan manual khusus storage kuota kritis dibutuhkan di masa depan.
 *
 * @param {string} dirPath - Folder upload yang akan diperiksa
 * @param {number} [maxAgeDays=0] - Batas usia berkas dalam hari. Jika 0 atau <= 0, tidak ada berkas yang dihapus.
 * @returns {{deletedCount: number, freedBytes: number}}
 */
function cleanupOldUploads(dirPath, maxAgeDays = 0) {
  // Jika maxAgeDays <= 0, fitur retensi otomatis dinonaktifkan (simpan permanen)
  if (!maxAgeDays || maxAgeDays <= 0 || !fs.existsSync(dirPath)) {
    return { deletedCount: 0, freedBytes: 0 };
  }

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
