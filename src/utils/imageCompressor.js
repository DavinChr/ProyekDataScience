/**
 * @file imageCompressor.js
 * @description Utilitas kompresi gambar berbasis HTML5 Canvas di sisi browser pengguna.
 * Mereduksi foto kamera ponsel beresolusi tinggi (5MB - 12MB) menjadi ~60KB - 150KB WebP
 * sebelum proses upload dimulai, menghemat kuota internet dan mengoptimalkan penyimpanan permanen.
 */

export async function compressImageClient(file, options = {}) {
  const { maxWidth = 1280, maxHeight = 1280, quality = 0.75 } = options;

  if (!file || !file.type || !file.type.startsWith('image/')) {
    return file;
  }

  // Jika ukuran sudah sangat kecil (<= 150 KB), lewati kompresi
  if (file.size <= 150 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Pertahankan rasio aspek gambar saat di-scale down
        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        // Konversi ke format WebP terkompresi
        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size >= file.size) {
              resolve(file); // Jika tidak mengecil, gunakan file asli
              return;
            }

            const actualType = blob.type || 'image/webp';
            const extMap = {
              'image/webp': '.webp',
              'image/jpeg': '.jpg',
              'image/png': '.png',
            };
            const targetExt = extMap[actualType] || '.webp';
            const cleanName = file.name.replace(/\.[^/.]+$/, '');
            const compressedFile = new File([blob], `${cleanName}${targetExt}`, {
              type: actualType,
              lastModified: Date.now(),
            });
            resolve(compressedFile);
          },
          'image/webp',
          quality
        );
      };

      img.onerror = () => resolve(file);
      img.src = e.target.result;
    };

    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}
