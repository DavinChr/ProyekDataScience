// Komponen statistik ringkasan KPI publik Program MBG Kota Bandung (animasi angka bertahap)

import React, { useEffect, useState } from 'react';
import { useDataWarehouse } from '../context/DataWarehouse';

// Definisi kartu KPI untuk tampilan publik
const PUBLIC_CARDS = [
  { key: 'totalSekolah', label: 'Sekolah Penerima', desc: 'Jumlah sekolah penerima manfaat MBG', icon: 'school', color: 'var(--accent-blue)' },
  { key: 'totalSPPG', label: 'Dapur SPPG Aktif', desc: 'Sentra dapur aktif beroperasi', icon: 'sppg', color: '#60A5FA' },
  { key: 'totalPorsi', label: 'Porsi / Hari', desc: 'Kapasitas penyaluran per hari', icon: 'porsi', color: '#34D399' },
  { key: 'totalRelasi', label: 'Rute Distribusi', desc: 'Jalur distribusi logistik MBG', icon: 'route', color: '#A78BFA' },
];

const ICONS = {
  school: <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l9-5-9-5-9 5 9 5z M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />,
  sppg: <path strokeLinecap="round" strokeLinejoin="round" d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.36 48.36 0 0012 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75Z" />,
  porsi: <path strokeLinecap="round" strokeLinejoin="round" d="M15.362 5.214A8.252 8.252 0 0112 21 8.25 8.25 0 016.038 7.047 8.287 8.287 0 009 9.601a8.983 8.983 0 013.361-6.867 8.21 8.21 0 003 2.48z" />,
  route: <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />,
};

// Menampilkan transisi penambahan angka secara halus (count up effect)
function AnimatedNumber({ target }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!target) return;
    const steps = 60, step = target / steps;
    let cur = 0;
    const iv = setInterval(() => {
      cur += step;
      if (cur >= target) { setVal(target); clearInterval(iv); }
      else setVal(Math.floor(cur));
    }, 16);
    return () => clearInterval(iv);
  }, [target]);
  return <>{typeof target === 'number' ? val.toLocaleString('id-ID') : (target ?? '—')}</>;
}

export default function Statistics() {
  const { kpis } = useDataWarehouse();
  return (
    <section id="statistics" className="max-w-7xl mx-auto px-6 py-16">
      {/* S1 FIX: spacing rhythm — mb-3 label, mb-8 heading untuk proporsi seimbang */}
      <p className="text-[10px] font-black uppercase tracking-[0.3em] mb-3 text-center" style={{ color: 'var(--text-muted)' }}>
        Data Real-Time
      </p>
      <h2 className="font-playfair text-3xl text-center mb-8 font-bold" style={{ color: 'var(--text-primary)' }}>
        Statistik Program MBG
      </h2>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        {PUBLIC_CARDS.map(({ key, label, desc, icon, color }) => (
          <div key={key} className="glass-card rounded-2xl p-6 text-center group hover:scale-[1.02] transition-transform">
            <div className="mx-auto mb-3 w-11 h-11 rounded-xl flex items-center justify-center"
              style={{ background: `${color}15`, color }}>
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                {ICONS[icon]}
              </svg>
            </div>
            <p className="text-3xl font-bold font-playfair mb-1" style={{ color }}>
              <AnimatedNumber target={kpis[key]} />
            </p>
            <p className="text-[10px] uppercase tracking-widest font-black" style={{ color: 'var(--text-primary)' }}>
              {label}
            </p>
            {desc && <p className="text-[11px] mt-2 leading-relaxed mx-auto max-w-[200px]" style={{ color: 'var(--text-secondary)' }}>{desc}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}