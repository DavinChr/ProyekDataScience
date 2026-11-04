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
      className="w-[90%] max-w-7xl mx-auto min-h-[72vh] flex flex-col md:flex-row items-center gap-12 md:gap-16 py-12 relative z-10"
      aria-labelledby="hero-heading"
    >
      {/* ── Left: Copy ────────────────────────────────────────────── */}
      <div className="md:w-1/2 flex flex-col gap-6">

        {/* Program badge — inline, not eyebrow */}
        <div
          className="inline-flex items-center gap-2 self-start px-4 py-1.5 rounded-full text-sm font-semibold"
          style={{
            background: 'rgba(146,208,93,0.12)',
            color: 'var(--color-brand-secondary)',
            border: '1px solid rgba(146,208,93,0.25)',
          }}
        >
          <span
            className="w-2 h-2 rounded-full animate-pulse"
            style={{ background: 'var(--color-brand-secondary)' }}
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
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => scrollTo('mapping')}
            className="btn btn-primary"
            style={{ fontSize: '16px', fontWeight: 600 }}
          >
            Lihat Peta Sebaran SPPG
          </button>
          <button
            type="button"
            onClick={() => scrollTo('statistics')}
            className="btn btn-outline"
            style={{ fontSize: '16px', fontWeight: 600 }}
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
        {/* Ambient glow — brand green */}
        <div
          className="absolute -inset-6 rounded-full transition-opacity duration-700"
          style={{
            background: 'radial-gradient(circle, rgba(146,208,93,0.08) 0%, transparent 70%)',
            opacity: paused ? 1.4 : 1,
          }}
          aria-hidden="true"
        />

        {/* Slideshow container — radius 40px per spec */}
        <div
          className="relative overflow-hidden"
          style={{
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--color-border-default)',
            boxShadow: '0 20px 60px rgba(7,30,73,0.10)',
          }}
        >
          {/* Image stack */}
          <div className="relative w-full" style={{ height: '420px' }}>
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
                  borderRadius: 'var(--radius-sm)',
                }}
                loading={i === 0 ? 'eager' : 'lazy'}
              />
            ))}

            {/* Scrim — legibility of controls */}
            <div
              className="absolute inset-0"
              style={{
                background: 'linear-gradient(to bottom, transparent 55%, rgba(7,30,73,0.5) 100%)',
                borderRadius: 'var(--radius-sm)',
              }}
              aria-hidden="true"
            />
          </div>

          {/* Prev button */}
          <button
            type="button"
            onClick={prev}
            aria-label="Foto sebelumnya"
            className="absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300"
            style={{ background: 'rgba(7,30,73,0.55)', color: '#fff', backdropFilter: 'blur(4px)' }}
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
            className="absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300"
            style={{ background: 'rgba(7,30,73,0.55)', color: '#fff', backdropFilter: 'blur(4px)' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>

          {/* Dot navigation */}
          <div
            className="absolute bottom-5 left-1/2 -translate-x-1/2 flex gap-2 items-center"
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
                className="rounded-full transition-all duration-300"
                style={{
                  width: i === current ? '24px' : '8px',
                  height: '8px',
                  background: i === current
                    ? 'var(--color-brand-secondary)'
                    : 'rgba(255,255,255,0.5)',
                  border: 'none',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
