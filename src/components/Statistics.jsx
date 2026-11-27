// Statistics.jsx — KPI ringkasan publik Program MBG Kota Bandung
// Cards: radius 40px solid surface (bukan glass), token colors, no eyebrow label,
// Plus Jakarta Sans Bold metric values, loading skeleton, hover border transition.

import React, { useEffect, useState, useRef } from 'react';
import { useDataWarehouse } from '../context/DataWarehouse';

const PUBLIC_CARDS = [
  {
    key: 'totalSekolah',
    label: 'Sekolah Penerima',
    desc: 'Jumlah sekolah penerima manfaat MBG',
    icon: 'school',
    accentVar: '--color-brand-primary',
  },
  {
    key: 'totalSPPG',
    label: 'Dapur SPPG Aktif',
    desc: 'Sentra dapur aktif beroperasi',
    icon: 'sppg',
    accentVar: '--color-brand-secondary',
  },
  {
    key: 'totalPorsi',
    label: 'Porsi per Hari',
    desc: 'Kapasitas penyaluran harian',
    icon: 'porsi',
    accentVar: '--color-brand-accent',
  },
  {
    key: 'totalRelasi',
    label: 'Rute Distribusi',
    desc: 'Jalur distribusi logistik MBG',
    icon: 'route',
    accentVar: '--color-stat-route',
  },
];

const ICON_PATHS = {
  school: (
    <>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M12 14l9-5-9-5-9 5 9 5z" />
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
    </>
  ),
  sppg: (
    <path strokeLinecap="round" strokeLinejoin="round"
      d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.36 48.36 0 0012 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75Z" />
  ),
  porsi: (
    <path strokeLinecap="round" strokeLinejoin="round"
      d="M15.362 5.214A8.252 8.252 0 0112 21 8.25 8.25 0 016.038 7.047 8.287 8.287 0 009 9.601a8.983 8.983 0 013.361-6.867 8.21 8.21 0 003 2.48z" />
  ),
  route: (
    <path strokeLinecap="round" strokeLinejoin="round"
      d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
  ),
};

// Count-up animation — hooks into intersection observer so it only fires
// when the card is visible, not on mount.
function AnimatedNumber({ target, isVisible }) {
  const [val, setVal] = useState(0);
  const rafRef = useRef(null);

  useEffect(() => {
    if (!isVisible || !target) return;
    const duration = 900; // ms
    const start = performance.now();
    const animate = (now) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out quad
      const eased = 1 - (1 - progress) ** 2;
      setVal(Math.round(eased * target));
      if (progress < 1) rafRef.current = requestAnimationFrame(animate);
    };
    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, [target, isVisible]);

  return <>{typeof target === 'number' ? val.toLocaleString('id-ID') : (target ?? '—')}</>;
}

// KPI card skeleton
function CardSkeleton() {
  return (
    <div
      className="flex flex-col items-center gap-3 sm:gap-4 p-4 sm:p-6 md:p-8 rounded-2xl md:rounded-[28px]"
      style={{
        background: 'var(--color-surface-strong)',
        border: '1px solid var(--color-border-default)',
      }}
      aria-hidden="true"
    >
      <div className="skeleton w-10 h-10 sm:w-11 sm:h-11 rounded-xl" />
      <div className="skeleton h-8 sm:h-10 w-16 sm:w-20 rounded-lg" />
      <div className="skeleton h-4 w-24 sm:w-28 rounded" />
      <div className="skeleton h-3 w-28 sm:w-36 rounded" />
    </div>
  );
}

// Single KPI card
function KPICard({ card, value, isVisible }) {
  const [hovered, setHovered] = useState(false);
  const isLoading = value === undefined || value === null;

  if (isLoading) return <CardSkeleton />;

  return (
    <article
      className="flex flex-col items-center text-center gap-2 sm:gap-3 p-4 sm:p-6 md:p-8 transition-all relative z-10 rounded-2xl md:rounded-[28px]"
      style={{
        background: 'var(--color-surface-strong)',
        border: `1px solid ${hovered ? 'var(--color-border-strong)' : 'var(--color-border-default)'}`,
        transition: `border-color var(--motion-instant) var(--ease-out),
                     box-shadow var(--motion-instant) var(--ease-out),
                     transform var(--motion-instant) var(--ease-out)`,
        boxShadow: hovered
          ? '0 12px 32px rgba(7,30,73,0.08)'
          : '0 2px 10px rgba(7,30,73,0.04)',
        transform: hovered ? 'translateY(-2px)' : 'none',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Icon container */}
      <div
        className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{
          background: `color-mix(in srgb, var(${card.accentVar}) 12%, transparent)`,
          color: `var(${card.accentVar})`,
        }}
        aria-hidden="true"
      >
        <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
          {ICON_PATHS[card.icon]}
        </svg>
      </div>

      {/* Metric value */}
      <p
        className="text-2xl sm:text-3xl md:text-4xl font-bold tabular-nums tracking-tight"
        style={{ color: 'var(--color-text-primary)' }}
        aria-label={`${card.label}: ${typeof value === 'number' ? value.toLocaleString('id-ID') : value}`}
      >
        <AnimatedNumber target={value} isVisible={isVisible} />
      </p>

      {/* Label */}
      <p
        className="text-xs sm:text-sm font-semibold leading-snug"
        style={{ color: 'var(--color-text-primary)' }}
      >
        {card.label}
      </p>

      {/* Description */}
      {card.desc && (
        <p
          className="text-[11px] sm:text-xs leading-relaxed max-w-[200px]"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {card.desc}
        </p>
      )}
    </article>
  );
}

export default function Statistics() {
  const { kpis } = useDataWarehouse();
  const sectionRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setIsVisible(true); },
      { threshold: 0.2 }
    );
    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="statistics"
      ref={sectionRef}
      className="max-w-7xl mx-auto px-4 sm:px-6 py-10 md:py-16 scroll-mt-20"
      aria-labelledby="stats-heading"
    >
      {/* Section header — no eyebrow, direct heading */}
      <h2
        id="stats-heading"
        className="text-section font-bold text-center mb-6 md:mb-10"
        style={{ color: 'var(--color-text-primary)' }}
      >
        Statistik Program MBG
      </h2>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 items-stretch">
        {PUBLIC_CARDS.map((card) => (
          <KPICard
            key={card.key}
            card={card}
            value={kpis[card.key]}
            isVisible={isVisible}
          />
        ))}
      </div>
    </section>
  );
}
