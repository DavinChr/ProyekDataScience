// Home.jsx — Halaman beranda publik
// Menyatukan: Header, Hero, Statistics, MapSection, Footer.
// Easter egg: klik "Kerja" di Footer 10x dalam 3 detik.
// id="main-content" untuk skip-to-content link di Header.

import React, { useState } from 'react';
import Header from '../components/Header';
import Hero from '../components/Hero';
import Statistics from '../components/Statistics';
import MapSection from '../components/MapSection';
import ErrorBoundary from '../components/ErrorBoundary';
import SasaranLayananSection from '../components/SasaranLayananSection';
import Footer from '../components/Footer';
import BatikBackground from '../components/BatikBackground';
import KopiTukuEasterEgg from '../components/KopiTukuEasterEgg';
import { usePageSEO } from '../hooks/usePageSEO';

export default function Home() {
  const [showEasterEgg, setShowEasterEgg] = useState(false);

  usePageSEO({
    title: 'Beranda — Monitoring MBG Kota Bandung',
    description:
      'Dashboard resmi monitoring Program Makanan Bergizi Gratis (MBG) Kota Bandung. Pantau distribusi, statistik penerima manfaat, dan peta persebaran dapur SPPG secara real-time.',
    canonical: 'https://sigma-mbg.bandung.go.id/',
    ogImage: 'https://sigma-mbg.bandung.go.id/images/MBG.jpg',
  });

  return (
    <div className="min-h-dvh md:min-h-screen relative overflow-x-hidden" style={{ color: 'var(--color-text-primary)' }}>
      {/* Ornamen Batik Latar Belakang (Transparansi Rendah & Responsif) */}
      <BatikBackground />

      {/* Bilah navigasi atas */}
      <Header />

      {/* id="main-content" — target dari skip-to-content link (relative z-10 di atas kanvas batik z-0) */}
      <main id="main-content" tabIndex={-1} className="relative z-10" style={{ outline: 'none' }}>

        {/* Hero Banner */}
        <section id="home" className="pt-20 md:pt-28 pb-4 md:pb-6 scroll-mt-20">
          <Hero />
        </section>

        {/* Statistik KPI */}
        <section aria-labelledby="stats-heading" className="py-4 md:py-6">
          <Statistics />
        </section>

        {/* Peta GIS — wrapper radius responsif, tinggi adaptif di HP agar tidak terjebak scroll */}
        <section
          id="mapping"
          aria-label="Peta interaktif persebaran SPPG"
          className="py-6 md:py-10 px-3 sm:px-4 md:px-8 lg:px-12 scroll-mt-20"
        >
          <div
            className="w-full max-w-[1600px] mx-auto shadow-xl h-[62dvh] min-h-[420px] max-h-[540px] md:h-[780px] lg:h-[860px] md:max-h-none rounded-2xl md:rounded-[28px]"
            style={{
              border: '1px solid var(--color-border-default)',
              background: 'var(--color-surface-muted)',
              overflow: 'hidden',
            }}
          >
            <ErrorBoundary label="Peta Interaktif">
              <MapSection />
            </ErrorBoundary>
          </div>
        </section>

        {/* Seksi Sasaran Pemenuhan Gizi & Portal Layanan Terintegrasi MBG */}
        <section
          id="layanan"
          aria-label="Sasaran dan Layanan Pangan Terintegrasi"
          className="py-6 md:py-8 px-4 md:px-8 lg:px-12 relative z-10 scroll-mt-20"
        >
          <SasaranLayananSection />
        </section>

        {/* Footer & Kontak */}
        <section id="contact" className="scroll-mt-20">
          <Footer onEasterEgg={() => setShowEasterEgg(true)} />
        </section>
      </main>

      {/* Easter Egg — klik "Kerja" 10x */}
      {showEasterEgg && (
        <KopiTukuEasterEgg onClose={() => setShowEasterEgg(false)} />
      )}
    </div>
  );
}
