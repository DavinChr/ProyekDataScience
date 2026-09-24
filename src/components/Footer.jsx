// Komponen Footer halaman publik yang memuat logo mitra kerja sama, tautan informasi, dan modal popup kebijakan/kontak
// Easter egg: klik kata "Kerja" 10x dalam 3 detik untuk memunculkan landing page rahasia

import React, { useState, useRef } from 'react';

export default function Footer({ onEasterEgg }) {
  const [activeModal, setActiveModal] = useState(null);
  const [clickHint, setClickHint] = useState(0); // 0 = tersembunyi
  const clickCountRef = useRef(0);
  const clickTimerRef = useRef(null);
  const hintTimerRef = useRef(null);

  // Handler klik tersembunyi di kata "Kerja"
  const handleKerjaClick = () => {
    clickCountRef.current += 1;
    const count = clickCountRef.current;
    clearTimeout(clickTimerRef.current);

    if (count >= 10) {
      // Trigger easter egg!
      clickCountRef.current = 0;
      setClickHint(0);
      clearTimeout(hintTimerRef.current);
      onEasterEgg?.();
    } else {
      // Tampilkan progress hint mulai dari klik ke-4
      if (count >= 4) {
        setClickHint(count);
        clearTimeout(hintTimerRef.current);
        hintTimerRef.current = setTimeout(() => setClickHint(0), 1300);
      }
      // Reset counter jika tidak ada klik selama 3 detik
      clickTimerRef.current = setTimeout(() => {
        clickCountRef.current = 0;
        setClickHint(0);
      }, 3000);
    }
  };

  return (
    <>
      <footer className="max-w-7xl mx-auto py-12 px-6 md:px-12 flex flex-col md:flex-row justify-between items-center gap-8 border-t" id="contact"
        style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="text-center md:text-left">
          <p className="text-sm font-semibold mb-3" style={{ color: 'var(--text-primary)' }}>
            Hasil{' '}
            <span
              id="easter-egg-trigger"
              onClick={handleKerjaClick}
              style={{ cursor: 'default', userSelect: 'none', position: 'relative' }}
            >
              Kerja
              {/* Progress badge — muncul saat klik ke-4 dan seterusnya */}
              {clickHint > 0 && (
                <span style={{
                  position: 'absolute',
                  bottom: '130%',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: '#D4851A',
                  color: 'white',
                  padding: '3px 10px',
                  borderRadius: '20px',
                  fontSize: '10px',
                  fontFamily: 'monospace',
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                  zIndex: 50,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                }}>
                  🔥 {clickHint}/10
                </span>
              )}
            </span>
            {' '}sama antara :
          </p>
          <div className="flex items-center justify-center md:justify-start space-x-3 mb-4 flex-wrap gap-y-3">
            <a href="https://www.unpar.ac.id/" target="_blank" rel="noopener noreferrer" title="Universitas Katolik Parahyangan" className="hover:opacity-80 transition-opacity">
              <img src="images/Unpar.png" className="h-12 w-auto object-contain" alt="UNPAR Logo" />
            </a>
            <a href="https://informatika.unpar.ac.id/" target="_blank" rel="noopener noreferrer" title="Informatika UNPAR" className="hover:opacity-80 transition-opacity">
              <img src="images/LogoInformatika2.png" className="h-12 w-auto object-contain" alt="Logo Informatika UNPAR" />
            </a>
            <a href="https://dkpp-kota.bandung.go.id/" target="_blank" rel="noopener noreferrer" title="DKPP Kota Bandung" className="hover:opacity-80 transition-opacity">
              <img src="images/DKPP.png" className="h-12 w-auto object-contain" alt="DKPP Logo" />
            </a>
            <a href="https://www.bandung.go.id/" target="_blank" rel="noopener noreferrer" title="Pemerintah Kota Bandung" className="hover:opacity-80 transition-opacity">
              <img src="images/KotaBandung.png" className="h-12 w-auto object-contain" alt="Kota Bandung Logo" />
            </a>
            <a href="https://informatika.unpar.ac.id/" target="_blank" rel="noopener noreferrer" title="Data Science UNPAR" className="hover:opacity-80 transition-opacity">
              <img src="images/Center for DS and AI.png" className="h-12 w-auto object-contain" alt="Center for DS and AI Logo" />
            </a>
            <a href="https://isustain.unpar.ac.id/" target="_blank" rel="noopener noreferrer" title="iSustain UNPAR" className="hover:opacity-80 transition-opacity">
              <img src="images/Sustain.png" className="h-12 w-auto object-contain" alt="Sustain Logo" />
            </a>
          </div>
          <p className="text-xs mt-1 font-medium" style={{ color: 'var(--text-muted)' }}>v3.3.1-beta &mdash; MBG Kota Bandung</p>
        </div>

        <div className="flex space-x-8 text-xs font-semibold tracking-widest uppercase">
          <button type="button" onClick={() => setActiveModal('privacy')} className="footer-link hover:underline transition-all">Privacy</button>
          <button type="button" onClick={() => setActiveModal('docs')} className="footer-link hover:underline transition-all">Documentation</button>
          <button type="button" onClick={() => setActiveModal('contact')} className="footer-link hover:underline transition-all">Contact Us</button>
        </div>
      </footer>

      {/* Modal dialog popup untuk Kebijakan Privasi, Dokumentasi, dan Kontak */}
      {activeModal && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="glass-card rounded-2xl p-6 max-w-lg w-full relative space-y-4 border shadow-2xl animate-fade-in" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
            <button
              onClick={() => setActiveModal(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-200 text-lg font-bold w-8 h-8 rounded-full flex items-center justify-center"
              style={{ background: 'var(--bg-elevated)' }}>
              ✕
            </button>

            {activeModal === 'privacy' && (
              <>
                <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                  🔒 Kebijakan Data &amp; Privasi
                </h3>
                <div className="text-xs space-y-2 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  <p>Sistem Pemetaan &amp; Analytics Makan Bergizi Gratis (MBG) Kota Bandung berkomitmen menjaga keamanan data lokasi dan informasi sasaran sekolah.</p>
                  <p>1. Data geospatial dan statistik sekolah diakses secara terbatas untuk keperluan perencanaan logistik pangan gizi Kota Bandung.</p>
                  <p>2. Hak akses administrator terlindungi dengan arsitektur berbasis peran (Role-Based Access Control) dan otentikasi aman.</p>
                  <p>3. Seluruh integrasi data dikelola bersama oleh Dinas Ketahanan Pangan dan Pertanian (DKPP) Kota Bandung serta Universitas Katolik Parahyangan.</p>
                </div>
              </>
            )}

            {activeModal === 'docs' && (
              <>
                <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                  📚 Dokumentasi Sistem MBG
                </h3>
                <div className="text-xs space-y-2.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  <p>Platform Analytics &amp; Gis Logistik MBG Kota Bandung menyajikan visualisasi interaktif dan analisis spasial.</p>
                  <ul className="list-disc pl-4 space-y-1">
                    <li><strong>Peta Interaktif:</strong> Memetakan titik SPPG, Sekolah Penerima Manfaat, Pasar, Koperasi, dan lokasi Buruan SAE.</li>
                    <li><strong>Kapasitas SPPG:</strong> Tabel pemantauan porsi dan pengurutan beban per dapur penyedia.</li>
                    <li><strong>Analisis Lanjutan:</strong> Analisis Blank Spot (kecamatan minim SPPG), Overload Warning, dan Rute Kritis berbasis data PostgreSQL live.</li>
                  </ul>
                  <p className="pt-2 text-[11px]">Dikembangkan oleh tim Data Science &amp; iSustain UNPAR untuk DKPP Kota Bandung.</p>
                </div>
              </>
            )}

            {activeModal === 'contact' && (
              <>
                <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                  ✉️ Kontak &amp; Informasi Resmi
                </h3>
                <div className="text-xs space-y-3 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  <div>
                    <p className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>Dinas Ketahanan Pangan dan Pertanian (DKPP) Kota Bandung</p>
                    <p className="mt-1">📍 Jl. Arjuna No.45, Husen Sastranegara, Kec. Cicendo, Kota Bandung, Jawa Barat 40174</p>
                    <p className="mt-1">🌐 Website: <a href="https://dkpp-kota.bandung.go.id/" target="_blank" rel="noopener noreferrer" className="underline text-blue-400 font-bold">dkpp-kota.bandung.go.id</a></p>
                  </div>
                  <hr style={{ borderColor: 'var(--border-subtle)' }} />
                  <div>
                    <p className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>Pengembang Platform Logistik &amp; Analytics</p>
                    <p className="mt-0.5">Data Science &amp; iSustain Universitas Katolik Parahyangan (UNPAR), Bandung</p>
                  </div>
                  <div className="pt-2">
                    <a
                      href="https://dkpp-kota.bandung.go.id/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full text-center py-2.5 rounded-xl font-bold text-white transition-opacity hover:opacity-90"
                      style={{ background: 'var(--accent-blue)' }}>
                      Hubungi / Kunjungi Portal DKPP Kota Bandung
                    </a>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}