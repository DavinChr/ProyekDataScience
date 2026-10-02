// Halaman beranda utama publik (Home.jsx) yang menyatukan komponen Header, Hero banner, Statistik KPI, Peta GIS, dan Footer
// Easter egg tersembunyi: klik kata "Kerja" di Footer 10x dalam 3 detik

import React, { useState } from 'react';
import Header from '../components/Header';
import Hero from '../components/Hero';
import Statistics from '../components/Statistics';
import MapSection from '../components/MapSection';
import Footer from '../components/Footer';
import KopiTukuEasterEgg from '../components/KopiTukuEasterEgg';
import { usePageSEO } from '../hooks/usePageSEO';

export default function Home() {
  const [showEasterEgg, setShowEasterEgg] = useState(false);

  // SEO: set title & meta description untuk halaman beranda
  usePageSEO({
    title: 'Beranda - Monitoring MBG Kota Bandung',
    description: 'Dashboard resmi monitoring Program Makanan Bergizi Gratis (MBG) Kota Bandung. Pantau distribusi, statistik penerima manfaat, dan peta persebaran dapur SPPG secara real-time.',
    canonical: 'https://mbg.bandung.go.id/',
    ogImage: 'https://mbg.bandung.go.id/images/MBG.jpg',
  });


  return (
    <div className="min-h-screen relative" style={{ color: 'var(--text-primary)' }}>
      <div className="bg-ornament"></div>
      
      {/* Bilah navigasi atas */}
      <Header />

      <main>
        {/* Bagian Hero Banner */}
        <section id="home" className="pt-28 pb-6">
          <Hero />
        </section>

        {/* Bagian Statistik Real-time */}
        <section id="statistics" className="py-6">
          <Statistics />
        </section>

        {/* Bagian Peta Interaktif dalam Bingkai Glassmorphism */}
        <section id="mapping" className="py-8 px-2 md:px-6 lg:px-10">
          <div className="w-full max-w-[1600px] mx-auto h-[850px] rounded-[3rem] glass-card shadow-2xl p-3 md:p-5">
            <div className="w-full h-full rounded-[2rem] overflow-hidden relative">
              <MapSection />
            </div>
          </div>
        </section>

        {/* Bagian Footer & Kontak */}
        <section id="contact">
          <Footer onEasterEgg={() => setShowEasterEgg(true)} />
        </section>
      </main>

      {/* Easter Egg — muncul saat kata "Kerja" di footer diklik 10x */}
      {showEasterEgg && (
        <KopiTukuEasterEgg onClose={() => setShowEasterEgg(false)} />
      )}
    </div>
  );
}