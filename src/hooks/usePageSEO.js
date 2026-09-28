/**
 * usePageSEO.js
 * Hook kustom untuk mengatur meta tag SEO secara dinamis per halaman.
 * Penting untuk SPA (Single Page App) agar setiap rute punya title & description unik.
 */

import { useEffect } from 'react';

/**
 * @param {Object} params
 * @param {string} params.title       - Judul halaman (akan muncul di tab browser & Google)
 * @param {string} params.description - Deskripsi halaman (muncul di snippet Google)
 * @param {string} [params.canonical] - URL kanonik halaman ini (opsional)
 * @param {string} [params.ogImage]   - URL gambar Open Graph (opsional)
 */
export function usePageSEO({ title, description, canonical, ogImage }) {
  useEffect(() => {
    // --- Update Title ---
    const fullTitle = title
      ? `${title} | MBG Bandung`
      : 'MBG Bandung - Dashboard Monitoring Makanan Bergizi Gratis Kota Bandung';
    document.title = fullTitle;

    // --- Helper: set atau buat meta tag ---
    const setMeta = (selector, value) => {
      if (!value) return;
      let el = document.querySelector(selector);
      if (!el) {
        el = document.createElement('meta');
        // Tentukan atribut name atau property dari selector
        if (selector.includes('property=')) {
          el.setAttribute('property', selector.match(/property="([^"]+)"/)[1]);
        } else {
          el.setAttribute('name', selector.match(/name="([^"]+)"/)[1]);
        }
        document.head.appendChild(el);
      }
      el.setAttribute('content', value);
    };

    // --- Helper: set atau buat link tag ---
    const setLink = (rel, href) => {
      if (!href) return;
      let el = document.querySelector(`link[rel="${rel}"]`);
      if (!el) {
        el = document.createElement('link');
        el.setAttribute('rel', rel);
        document.head.appendChild(el);
      }
      el.setAttribute('href', href);
    };

    // --- Terapkan semua meta ---
    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', fullTitle);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[property="og:url"]', canonical || window.location.href);
    setMeta('meta[name="twitter:title"]', fullTitle);
    setMeta('meta[name="twitter:description"]', description);

    if (ogImage) {
      setMeta('meta[property="og:image"]', ogImage);
      setMeta('meta[name="twitter:image"]', ogImage);
    }

    // --- Canonical URL ---
    setLink('canonical', canonical || window.location.href);

    // Cleanup: tidak perlu, karena hook ini selalu di-override saat navigasi berikutnya
  }, [title, description, canonical, ogImage]);
}
