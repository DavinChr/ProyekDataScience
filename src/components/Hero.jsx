// Hero.jsx — Banner utama halaman beranda
// Layout: split 50/50 desktop, teks kiri dominan, slideshow kanan.
// Typography: Plus Jakarta Sans Bold hero, pill CTAs, slideshow container.
// Interruptible slideshow: pause on hover/focus, accessible dot controls.

import { useState, useEffect, useCallback } from 'react';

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

const INTERVAL_MS = 4500;

export default function Hero() {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);

  const next = useCallback(() => {
    setCurrent((p) => (p + 1) % SLIDESHOW_IMAGES.length);
  }, []);

  const prev = useCallback(() => {
    setCurrent((p) => (p - 1 + SLIDESHOW_IMAGES.length) % SLIDESHOW_IMAGES.length);
  }, []);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(next, INTERVAL_MS);
    return () => clearInterval(timer);
  }, [paused, next]);

  const scrollTo = (id) =>
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <section
      className="w-[92%] sm:w-[90%] max-w-7xl mx-auto md:min-h-[72vh] flex flex-col md:flex-row items-center gap-8 md:gap-16 py-6 md:py-12 relative z-10"
      aria-labelledby="hero-heading"
    >
      {/* ── Left: Copy ────────────────────────────────────────────── */}
      <div className="w-full md:w-1/2 flex flex-col gap-4 sm:gap-6">

        {/* Program badge — inline, quiet neutral */}
        <div
          className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full text-xs font-semibold border"
          style={{
            background: 'var(--color-surface-muted)',
            borderColor: 'var(--color-border-default)',
            color: 'var(--color-text-secondary)',
          }}
        >
          <span
            className="w-2 h-2 rounded-full"
            style={{ background: 'var(--color-status-success)' }}
            aria-hidden="true"
          />
          Program Aktif · Kota Bandung
        </div>

        {/* Headline H1 */}
        <h1
          id="hero-heading"
          className="text-hero font-bold leading-tight"
          style={{
            color: 'var(--color-text-primary)',
            letterSpacing: '-0.025em',
          }}
        >
          Sistem Pemantauan{' '}
          <span style={{ color: 'var(--color-brand-secondary)' }}>
            Makan Bergizi Gratis
          </span>
        </h1>

        {/* Accent divider — brand identity */}
        <div
          className="flex gap-1 items-center"
          aria-hidden="true"
        >
          <div
            className="h-1 rounded-full"
            style={{ width: '40px', background: 'var(--color-brand-secondary)' }}
          />
          <div
            className="h-1 rounded-full opacity-40"
            style={{ width: '16px', background: 'var(--color-brand-accent)' }}
          />
        </div>

        {/* Body copy */}
        <p
          className="text-lead max-w-lg leading-relaxed"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          Makan Bergizi Gratis (MBG) adalah inisiatif strategis pemerintah Kota Bandung
          untuk memastikan setiap anak didik mendapatkan asupan nutrisi optimal.
          Pantau distribusi, statistik, dan peta sebaran secara real-time.
        </p>

        {/* CTA Buttons — pill shape */}
        <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-1 sm:pt-2">
          <button
            type="button"
            onClick={() => scrollTo('mapping')}
            className="btn btn-primary w-full sm:w-auto text-sm sm:text-base font-semibold"
          >
            Lihat Peta Sebaran SPPG
          </button>
          <button
            type="button"
            onClick={() => scrollTo('statistics')}
            className="btn btn-outline w-full sm:w-auto text-sm sm:text-base font-semibold"
          >
            Lihat Statistik Program
          </button>
        </div>
      </div>

      {/* ── Right: Slideshow ──────────────────────────────────────── */}
      <div
        className="md:w-1/2 w-full relative group"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        {/* Slideshow container */}
        <div
          className="relative overflow-hidden rounded-2xl md:rounded-[28px]"
          style={{
            border: '1px solid var(--color-border-default)',
            boxShadow: '0 20px 60px rgba(7,30,73,0.10)',
          }}
        >
          {/* Image stack */}
          <div className="relative w-full aspect-[16/10] sm:aspect-auto sm:h-[330px] md:h-[420px]">
            {SLIDESHOW_IMAGES.map((src, i) => (
              <img
                key={src}
                src={src}
                alt={`Dokumentasi kegiatan MBG Kota Bandung ${i + 1}`}
                className="absolute inset-0 w-full h-full object-cover"
                style={{
                  opacity: i === current ? 1 : 0,
                  transform: i === current ? 'scale(1)' : 'scale(1.04)',
                  transition: 'opacity 700ms ease, transform 700ms ease',
                }}
                loading={i === 0 ? 'eager' : 'lazy'}
              />
            ))}

            {/* Scrim — legibility of controls */}
            <div
              className="absolute inset-0"
              style={{
                background: 'linear-gradient(to bottom, transparent 55%, rgba(7,30,73,0.5) 100%)',
              }}
              aria-hidden="true"
            />
          </div>

          {/* Prev button */}
          <button
            type="button"
            onClick={prev}
            aria-label="Foto sebelumnya"
            className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center opacity-90 md:opacity-0 md:group-hover:opacity-100 active:scale-95 transition-[opacity,transform] duration-200"
            style={{ background: 'rgba(7,30,73,0.65)', color: '#fff' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          {/* Next button */}
          <button
            type="button"
            onClick={next}
            aria-label="Foto berikutnya"
            className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center opacity-90 md:opacity-0 md:group-hover:opacity-100 active:scale-95 transition-[opacity,transform] duration-200"
            style={{ background: 'rgba(7,30,73,0.65)', color: '#fff' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>

          {/* Dot navigation */}
          <div
            className="absolute bottom-2 sm:bottom-5 left-1/2 -translate-x-1/2 flex gap-0.5 sm:gap-2 items-center"
            role="tablist"
            aria-label="Navigasi foto"
          >
            {SLIDESHOW_IMAGES.map((_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                onClick={() => setCurrent(i)}
                aria-label={`Foto ${i + 1}`}
                aria-selected={i === current}
                className="p-1.5 sm:p-0 flex items-center justify-center cursor-pointer border-0 bg-transparent"
              >
                <span
                  className="block rounded-full transition-[width,background-color] duration-300"
                  style={{
                    width: i === current ? '24px' : '8px',
                    height: '8px',
                    background: i === current
                      ? 'var(--color-brand-secondary)'
                      : 'rgba(255,255,255,0.55)',
                    flexShrink: 0,
                  }}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
