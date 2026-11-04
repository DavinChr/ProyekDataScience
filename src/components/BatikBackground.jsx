// BatikBackground.jsx — Opsi B: Kain Tenun Songket + Segel Medallion Organik (Diagonal Balanced)
// Menggabungkan dasar anyaman tenun songket dengan 2 segel padi bergradasi melingkar (radial feather).
// Sudut kotak melebur mulus (100% bebas garis patah), posisi diagonal (kanan-atas Hero & kiri-bawah Footer).
// Kanvas berada di layer z-0, konten utama di layer z-10 (tidak saling menimpa).

import React from 'react';

export default function BatikBackground() {
  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden select-none z-0"
      aria-hidden="true"
    >
      {/* ── 1. Tekstur Dasar Kain Tenun Songket Nusantara (Full Canvas) ── */}
      <div className="batik-pattern-layer absolute inset-0 w-full h-full" />

      {/* ── 2. Segel Utama: Mandala Padi 2K HD Organik — Sudut Kanan Atas (Hero Frame) ── */}
      <div
        className="batik-ornament-wrap batik-float-slow absolute"
        style={{
          top: '-40px',
          right: '-40px',
          width: 'clamp(380px, 38vw, 640px)',
          height: 'clamp(380px, 38vw, 640px)',
          opacity: 0.06,
          maskImage: 'radial-gradient(circle at center, black 40%, rgba(0,0,0,0.6) 62%, transparent 88%)',
          WebkitMaskImage: 'radial-gradient(circle at center, black 40%, rgba(0,0,0,0.6) 62%, transparent 88%)',
        }}
      >
        <img
          src="/images/ornaments/batik-mandala-light.png"
          alt=""
          className="batik-img-light w-full h-full object-contain"
        />
        <img
          src="/images/ornaments/batik-mandala-dark.png"
          alt=""
          className="batik-img-dark w-full h-full object-contain"
        />
      </div>

      {/* ── 3. Segel Penyeimbang: Belah Ketupat Padi Organik — Sudut Kiri Bawah (Footer Frame) ── */}
      <div
        className="batik-ornament-wrap absolute"
        style={{
          bottom: '-60px',
          left: '-60px',
          width: 'clamp(280px, 28vw, 460px)',
          height: 'clamp(280px, 28vw, 460px)',
          opacity: 0.035,
          maskImage: 'radial-gradient(circle at center, black 40%, rgba(0,0,0,0.6) 62%, transparent 88%)',
          WebkitMaskImage: 'radial-gradient(circle at center, black 40%, rgba(0,0,0,0.6) 62%, transparent 88%)',
        }}
      >
        <img
          src="/images/ornaments/batik-diamond-light.png"
          alt=""
          className="batik-img-light w-full h-full object-contain"
        />
        <img
          src="/images/ornaments/batik-diamond-dark.png"
          alt=""
          className="batik-img-dark w-full h-full object-contain"
        />
      </div>
    </div>
  );
}
