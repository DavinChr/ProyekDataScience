// Komponen Hero banner utama dengan tajuk program MBG dan slider gambar kegiatan

import { useState, useEffect, useCallback } from 'react';

// Daftar gambar dokumentasi kegiatan MBG Kota Bandung
const SLIDESHOW_IMAGES = [
  'images/slideshow Images/IMG-20260714-WA0001.jpg',
  'images/slideshow Images/IMG-20260714-WA0002.jpg',
  'images/slideshow Images/IMG-20260714-WA0003.jpg',
  'images/slideshow Images/IMG-20260714-WA0004.jpg',
  'images/slideshow Images/IMG-20260714-WA0005.jpg',
  'images/slideshow Images/IMG-20260714-WA0006.jpg',
  'images/slideshow Images/IMG-20260714-WA0007.jpg',
  'images/slideshow Images/IMG-20260714-WA0008.jpg',
  'images/slideshow Images/IMG-20260714-WA0009.jpg',
  'images/slideshow Images/IMG-20260714-WA0010.jpg',
  'images/slideshow Images/IMG-20260714-WA0011.jpg',
];

const INTERVAL_MS = 4000;

export default function Hero() {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const next = useCallback(() => {
    setCurrent((prev) => (prev + 1) % SLIDESHOW_IMAGES.length);
  }, []);

  const prev = useCallback(() => {
    setCurrent((prev) => (prev - 1 + SLIDESHOW_IMAGES.length) % SLIDESHOW_IMAGES.length);
  }, []);

  // Interval otomatis pergantian gambar slider
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(next, INTERVAL_MS);
    return () => clearInterval(timer);
  }, [paused, next]);

  return (
    <section className="w-[90%] max-w-7xl mx-auto min-h-[70vh] flex flex-col md:flex-row items-center justify-between gap-12 py-12" id="home">
      <div className="md:w-1/2 space-y-6">
        {/* T1 FIX: tracking-tight untuk display text besar — Apple §15: negative tracking sebanding ukuran */}
        <h1 className="font-playfair text-5xl md:text-7xl leading-tight tracking-tight" style={{ color: 'var(--text-primary)' }}>
          MBG <span className="text-bgn-green italic block mt-2">Kota Bandung</span>
        </h1>
        <div className="w-24 h-1 bg-bgn-green"></div>
        <p className="text-lg font-light leading-relaxed max-w-lg" style={{ color: 'var(--text-secondary)' }}>
          Makan Bergizi Gratis (MBG) adalah inisiatif strategis pemerintah Kota Bandung untuk memperkuat ketahanan pangan keluarga dan memastikan setiap anak didik mendapatkan asupan nutrisi optimal demi masa depan yang lebih cerah.
        </p>
        <div className="flex space-x-4 pt-4">
          <button
            onClick={() => scrollTo('mapping')}
            className="px-8 py-3 font-bold rounded-sm transition-all transform hover:-translate-y-1"
            style={{ background: 'var(--accent-blue)', color: '#ffffff' }}>Pelajari Lebih Lanjut</button>
          <button
            onClick={() => scrollTo('statistics')}
            className="px-8 py-3 font-bold rounded-sm transition-all lihat-data-link border"
            style={{ borderColor: 'var(--border-subtle)' }}>Lihat Data</button>
        </div>
      </div>

      {/* Slideshow Gambar */}
      <div
        className="md:w-1/2 relative group"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className="absolute -inset-4 bg-bgn-green/10 blur-2xl rounded-full group-hover:bg-bgn-green/20 transition-all duration-700"></div>
        <div className="relative rounded-2xl overflow-hidden frame-border p-4">
          {/* Gambar */}
          <div className="relative w-full" style={{ height: '420px' }}>
            {SLIDESHOW_IMAGES.map((src, i) => (
              <img
                key={src}
                alt={`MBG Kota Bandung ${i + 1}`}
                src={src}
                className="absolute inset-0 w-full h-full object-cover rounded-xl transition-all duration-700 ease-in-out"
                style={{
                  opacity: i === current ? 1 : 0,
                  transform: i === current ? 'scale(1)' : 'scale(1.05)',
                }}
              />
            ))}
          </div>

          {/* Tombol navigasi slide sebelumnya & berikutnya */}
          <button
            onClick={prev}
            aria-label="Previous slide"
            className="absolute left-6 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300"
            style={{ background: 'rgba(0,0,0,0.45)', color: '#fff', backdropFilter: 'blur(4px)' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
          </button>
          <button
            onClick={next}
            aria-label="Next slide"
            className="absolute right-6 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300"
            style={{ background: 'rgba(0,0,0,0.45)', color: '#fff', backdropFilter: 'blur(4px)' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
          </button>

          {/* Indikator titik navigasi slide */}
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2">
            {SLIDESHOW_IMAGES.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrent(i)}
                aria-label={`Go to slide ${i + 1}`}
                className="rounded-full transition-all duration-300"
                style={{
                  width: i === current ? '24px' : '8px',
                  height: '8px',
                  background: i === current ? 'var(--accent-blue)' : 'rgba(255,255,255,0.5)',
                  border: 'none',
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}