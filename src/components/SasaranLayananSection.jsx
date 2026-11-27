// SasaranLayananSection.jsx — Seksi Layanan Terkait & Sumber Informasi MBG Kota Bandung
// Desain bersih, elegan, bersahaja (editorial typography & ornamen Batik Nusantara)
// 3 Kartu Layanan Terkait:
// 1. Harga: https://share.google/29JqTjACA7lhsKmkI (Sumber: Sistem Aplikasi Komoditas Laporan Pangan Terkini)
// 2. Pemeriksaan Keamanan Pangan: https://ewasmut.bandung.go.id/ (EWASMUT DKPP Kota Bandung)
// 3. Halo Bandung: https://halo.bandung.go.id/ (Pemerintah Kota Bandung)

import React, { useState } from 'react';

const SERVICE_CARDS = [
  {
    id: 'harga',
    category: 'Harga Pangan',
    title: 'Laporan Harga Komoditas',
    frontDescription:
      'Pemantauan harian harga bahan pangan pokok dan komoditas strategis di pasar-pasar Kota Bandung untuk menjaga stabilitas pasokan serta transparansi publik.',
    pillTitle: 'Laporan Harga Pangan',
    pillSubtitle: 'Sistem Laporan Pangan Terkini',
    url: 'https://share.google/29JqTjACA7lhsKmkI',
    sourceLabel: 'Sistem Aplikasi Komoditas Laporan Pangan Terkini',
    backDescription:
      'Aplikasi resmi pemantauan harga komoditas pangan pokok (beras, telur, daging, sayuran) langsung dari pasar tradisional se-Kota Bandung secara real-time.',
    ctaText: 'Buka Laporan Harga',
  },
  {
    id: 'keamanan',
    category: 'Keamanan Pangan',
    title: 'Pemeriksaan Keamanan Pangan',
    frontDescription:
      'Pengawasan mutu dan pengujian keamanan pangan segar asal tumbuhan (PSAT), sertifikasi prima, serta inspeksi higienitas pada dapur SPPG Kota Bandung.',
    pillTitle: 'EWASMUT Kota Bandung',
    pillSubtitle: 'Pengawasan Mutu Pangan Segar',
    url: 'https://ewasmut.bandung.go.id/',
    sourceLabel: 'EWASMUT — DKPP Kota Bandung',
    backDescription:
      'Platform pengawasan mutu pangan segar dan pengujian residu pestisida laboratorium oleh DKPP Kota Bandung untuk menjamin makanan bergizi aman dikonsumsi.',
    ctaText: 'Kunjungi EWASMUT',
  },
  {
    id: 'halo-bandung',
    category: 'Layanan Pengaduan',
    title: 'Halo Bandung',
    frontDescription:
      'Kanal resmi aspirasi warga dan pengaduan terpadu Pemerintah Kota Bandung untuk menyampaikan laporan distribusi pangan, mutu makanan, maupun layanan publik.',
    pillTitle: 'Halo Bandung 112',
    pillSubtitle: 'Layanan Aspirasi & Pengaduan',
    url: 'https://halo.bandung.go.id/',
    sourceLabel: 'Pemerintah Kota Bandung',
    backDescription:
      'Pusat kontak dan pengaduan terpusat warga Kota Bandung untuk menyampaikan masukan, laporan kendala distribusi makanan bergizi, atau tanggap darurat 24 jam.',
    ctaText: 'Buka Halo Bandung',
  },
];

export default function SasaranLayananSection() {
  const [flippedCards, setFlippedCards] = useState({});

  const toggleFlip = (id, e) => {
    e?.stopPropagation();
    setFlippedCards((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleCardClick = (url) => {
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto py-6">
      {/* ── Section Header (Jelas, tegas, kontras tinggi) ───────── */}
      <div className="mb-8">
        <h2
          className="text-2xl sm:text-3xl font-bold tracking-tight"
          style={{ color: 'var(--color-text-primary)' }}
        >
          Layanan Terkait & Sumber Informasi
        </h2>
        <p
          className="mt-1.5 text-sm sm:text-base max-w-2xl leading-relaxed"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          Akses langsung ke portal pemantauan harga komoditas pasar, sertifikasi keamanan pangan segar, serta saluran aduan resmi Kota Bandung.
        </p>
      </div>

      {/* ── 3 Cards Grid Layout ──────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
        {SERVICE_CARDS.map((card) => {
          const isFlipped = !!flippedCards[card.id];

          return (
            <div
              key={card.id}
              className={`flip-card-perspective group h-[380px] sm:h-[440px] cursor-pointer select-none ${
                isFlipped ? 'is-flipped' : ''
              }`}
              onClick={() => handleCardClick(card.url)}
              role="button"
              tabIndex={0}
              aria-label={`${card.title}. Klik untuk membuka tautan resmi ${card.sourceLabel}.`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCardClick(card.url);
                }
              }}
            >
              {/* Inner 3D Container */}
              <div
                className={`flip-card-inner transition-transform duration-500 ${
                  isFlipped ? 'is-flipped' : ''
                }`}
              >
                {/* ══════════════════════════════════════════════════════
                    SISI DEPAN (FRONT FACE)
                    Palet tenang, selaras dengan dashboard (#FBF9F5)
                    Tipografi editorial bersih tanpa clipart kartun
                    ══════════════════════════════════════════════════════ */}
                <div
                  className="flip-card-front p-5 sm:p-7 flex flex-col justify-between relative overflow-hidden"
                  style={{
                    backgroundColor: 'var(--color-surface-strong)',
                    border: '1px solid var(--color-border-default)',
                    boxShadow: '0 4px 18px -2px rgba(7, 30, 73, 0.06)',
                  }}
                >
                  {/* Watermark Tenun Halus di Latar Depan */}
                  <div
                    className="absolute inset-0 pointer-events-none opacity-[0.035]"
                    style={{
                      backgroundImage: `url('/images/ornaments/batik-pattern.svg')`,
                      backgroundSize: '40px 40px',
                    }}
                    aria-hidden="true"
                  />

                  {/* ── Bagian Atas: Kategori & Judul ── */}
                  <div className="relative z-10">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className="inline-block px-3 py-1 rounded-full text-xs font-semibold tracking-wide uppercase"
                        style={{
                          backgroundColor: 'rgba(7, 30, 73, 0.05)',
                          color: 'var(--color-brand-primary)',
                          border: '1px solid rgba(7, 30, 73, 0.08)',
                        }}
                      >
                        {card.category}
                      </span>

                      {/* Icon Balik Halus */}
                      <span
                        className="inline-flex items-center gap-1 text-[11px] font-medium opacity-60 hover:opacity-100 transition-opacity"
                        style={{ color: 'var(--color-text-muted)' }}
                        title="Balik kartu"
                        onClick={(e) => toggleFlip(card.id, e)}
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                      </span>
                    </div>

                    <h3
                      className="text-xl sm:text-2xl font-bold tracking-tight leading-snug mt-1"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      {card.title}
                    </h3>
                  </div>

                  {/* ── Bagian Tengah: Teks Deskripsi Editorial ── */}
                  <div className="relative z-10 my-auto py-2">
                    <p
                      className="text-sm sm:text-base leading-relaxed font-normal"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      {card.frontDescription}
                    </p>
                  </div>

                  {/* ── Bagian Bawah: Frosted Pill Bersih ── */}
                  <div className="relative z-10 mt-auto">
                    <div
                      className="w-full py-3 px-4 rounded-2xl text-center transition-all duration-300"
                      style={{
                        background: 'rgba(244, 248, 251, 0.90)',
                        border: '1px solid var(--color-border-default)',
                        backdropFilter: 'blur(8px)',
                      }}
                    >
                      <p
                        className="text-sm font-bold leading-tight"
                        style={{ color: 'var(--color-text-primary)' }}
                      >
                        {card.pillTitle}
                      </p>
                      <p
                        className="text-xs font-medium leading-tight mt-0.5 truncate"
                        style={{ color: 'var(--color-text-muted)' }}
                      >
                        {card.pillSubtitle}
                      </p>
                    </div>
                  </div>

                  {/* ── Ornamen Batik Padi Asli Nusantara (Sudut Khas MBG) ── */}
                  <div
                    className="batik-ornament-wrap absolute bottom-0 right-0 pointer-events-none select-none z-0 overflow-hidden"
                    style={{ width: '130px', height: '130px' }}
                    aria-hidden="true"
                  >
                    <img
                      src="/images/ornaments/batik-mandala-light.png"
                      alt=""
                      className="batik-img-light absolute -bottom-8 -right-8 w-32 h-32 object-contain opacity-40 transition-transform duration-500 group-hover:scale-110"
                    />
                    <img
                      src="/images/ornaments/batik-mandala-dark.png"
                      alt=""
                      className="batik-img-dark absolute -bottom-8 -right-8 w-32 h-32 object-contain opacity-30 transition-transform duration-500 group-hover:scale-110"
                    />
                  </div>
                </div>

                {/* ══════════════════════════════════════════════════════
                    SISI BELAKANG (BACK FACE - Terbuka saat Hover)
                    Warna tenang, seimbang, tidak ngejreng, teks sangat jelas
                    ══════════════════════════════════════════════════════ */}
                <div
                  className="flip-card-back p-5 sm:p-7 flex flex-col justify-between relative overflow-hidden"
                  style={{
                    backgroundColor: 'var(--color-surface-strong)',
                    border: '1px solid rgba(7, 30, 73, 0.16)',
                    boxShadow: '0 8px 24px -2px rgba(7, 30, 73, 0.10)',
                  }}
                >
                  {/* Watermark Halus */}
                  <div
                    className="absolute inset-0 pointer-events-none opacity-[0.035]"
                    style={{
                      backgroundImage: `url('/images/ornaments/batik-pattern.svg')`,
                      backgroundSize: '40px 40px',
                    }}
                    aria-hidden="true"
                  />

                  {/* ── Header Belakang ── */}
                  <div className="relative z-10">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className="inline-block px-3 py-1 rounded-full text-xs font-semibold tracking-wide uppercase"
                        style={{
                          backgroundColor: 'rgba(7, 30, 73, 0.05)',
                          color: 'var(--color-brand-primary)',
                          border: '1px solid rgba(7, 30, 73, 0.08)',
                        }}
                      >
                        Informasi Portal
                      </span>

                      {/* Icon Balik Halus */}
                      <span
                        className="inline-flex items-center gap-1 text-[11px] font-medium opacity-60 hover:opacity-100 transition-opacity"
                        style={{ color: 'var(--color-text-muted)' }}
                        title="Kembali ke sisi depan"
                        onClick={(e) => toggleFlip(card.id, e)}
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                      </span>
                    </div>

                    <h3
                      className="text-xl sm:text-2xl font-bold tracking-tight leading-snug mt-1"
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      {card.title}
                    </h3>
                  </div>

                  {/* ── Konten Detail & Kotak Sumber ── */}
                  <div className="relative z-10 my-auto py-2">
                    <div
                      className="p-3 rounded-2xl mb-3 flex flex-col justify-center min-h-[58px]"
                      style={{
                        backgroundColor: 'rgba(7, 30, 73, 0.04)',
                        border: '1px solid rgba(7, 30, 73, 0.08)',
                      }}
                    >
                      <p
                        className="text-[10px] uppercase tracking-wider font-bold"
                        style={{ color: 'var(--color-brand-primary)' }}
                      >
                        Sumber / Pengelola
                      </p>
                      <p
                        className="text-xs sm:text-sm font-semibold mt-0.5 leading-snug line-clamp-1"
                        style={{ color: 'var(--color-text-primary)' }}
                        title={card.sourceLabel}
                      >
                        {card.sourceLabel}
                      </p>
                    </div>

                    <p
                      className="text-sm sm:text-base leading-relaxed font-normal"
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      {card.backDescription}
                    </p>
                  </div>

                  {/* ── Tombol CTA Berwibawa & Tidak Ngejreng ── */}
                  <div className="relative z-10 mt-auto">
                    <div
                      className="w-full py-3 px-4 rounded-2xl font-semibold text-sm text-center flex items-center justify-center gap-2 transition-all duration-200 shadow-sm"
                      style={{
                        backgroundColor: 'var(--color-brand-primary)',
                        color: '#FFFFFF',
                      }}
                    >
                      <span>{card.ctaText}</span>
                      <svg
                        className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                    </div>
                  </div>

                  {/* Ornamen Batik Padi Sudut (Sisi Belakang) */}
                  <div
                    className="batik-ornament-wrap absolute bottom-0 right-0 pointer-events-none select-none z-0 overflow-hidden"
                    style={{ width: '110px', height: '110px' }}
                    aria-hidden="true"
                  >
                    <img
                      src="/images/ornaments/batik-mandala-light.png"
                      alt=""
                      className="batik-img-light absolute -bottom-6 -right-6 w-28 h-28 object-contain opacity-25"
                    />
                    <img
                      src="/images/ornaments/batik-mandala-dark.png"
                      alt=""
                      className="batik-img-dark absolute -bottom-6 -right-6 w-28 h-28 object-contain opacity-20"
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
