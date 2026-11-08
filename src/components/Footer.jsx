// Footer.jsx — Footer halaman publik
// Partner logos, kebijakan privasi, dokumentasi, kontak.
// Easter egg: klik "Kerja" 10x dalam 3 detik — DIPERTAHANKAN SEPENUHNYA.
// Typography: Plus Jakarta Sans, footer links sentence case.

import React, { useState, useRef } from 'react';
import { API_BASE } from '../api/apiClient';

export default function Footer({ onEasterEgg }) {
  const [activeModal, setActiveModal] = useState(null);
  const [clickHint, setClickHint] = useState(0);
  const clickCountRef = useRef(0);
  const clickTimerRef = useRef(null);
  const hintTimerRef = useRef(null);

  // ── Easter egg logic — PRESERVED ──────────────────────────────
  const handleKerjaClick = () => {
    clickCountRef.current += 1;
    const count = clickCountRef.current;
    clearTimeout(clickTimerRef.current);

    if (count >= 10) {
      clickCountRef.current = 0;
      setClickHint(0);
      clearTimeout(hintTimerRef.current);
      onEasterEgg?.();
    } else {
      if (count >= 4) {
        setClickHint(count);
        clearTimeout(hintTimerRef.current);
        hintTimerRef.current = setTimeout(() => setClickHint(0), 1300);
      }
      clickTimerRef.current = setTimeout(() => {
        clickCountRef.current = 0;
        setClickHint(0);
      }, 3000);
    }
  };

  const FOOTER_LINKS = [
    { id: 'privacy', label: 'Kebijakan Privasi' },
    { id: 'docs', label: 'Dokumentasi' },
    { id: 'contact', label: 'Hubungi Kami' },
  ];

  const GOV_PARTNERS = [
    { href: 'https://www.bandung.go.id/', title: 'Pemerintah Kota Bandung', src: 'images/KotaBandung.png', alt: 'Logo Kota Bandung', h: 'h-9' },
    { href: 'https://dkpp-kota.bandung.go.id/', title: 'DKPP Kota Bandung', src: 'images/DKPP.png', alt: 'Logo DKPP Kota Bandung', h: 'h-8' },
  ];

  const ACADEMIC_PARTNERS = [
    { href: 'https://www.unpar.ac.id/', title: 'Universitas Katolik Parahyangan', src: 'images/Unpar.png', alt: 'Logo UNPAR', h: 'h-9' },
    { href: 'https://informatika.unpar.ac.id/', title: 'Informatika UNPAR', src: 'images/if-unpar.png', alt: 'Logo Informatika UNPAR', h: 'h-8' },
    { href: 'https://informatika.unpar.ac.id/', title: 'Pusat Studi Data Science & AI UNPAR', src: 'images/pusdi-if-unpar.png', alt: 'Logo Pusat Studi Data Science UNPAR', h: 'h-8' },
    { href: 'https://isustain.unpar.ac.id/', title: 'iSustain UNPAR', src: 'images/Sustain.png', alt: 'Logo iSustain UNPAR', h: 'h-8' },
  ];

  return (
    <>
      <footer
        id="contact"
        className="max-w-7xl mx-auto py-12 px-6 md:px-12 border-t"
        style={{ borderColor: 'var(--color-border-default)' }}
      >
        <div className="flex flex-col md:flex-row justify-between items-start gap-10">

          {/* ── Left: Partners ──────────────────────────────────── */}
          <div>
            <p
              className="text-sm font-semibold mb-4"
              style={{ color: 'var(--color-text-primary)' }}
            >
              Hasil{' '}
              {/* Easter egg trigger — tetap ada, tidak diubah */}
              <span
                id="easter-egg-trigger"
                onClick={handleKerjaClick}
                style={{ cursor: 'default', userSelect: 'none', position: 'relative' }}
              >
                Kerja
                {clickHint > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      bottom: '130%',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      background: 'var(--color-brand-accent)',
                      color: 'white',
                      padding: '2px 10px',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '11px',
                      fontFamily: 'inherit',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      pointerEvents: 'none',
                      zIndex: 50,
                      boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
                    }}
                  >
                    🔥 {clickHint}/10
                  </span>
                )}
              </span>
              {' '}sama antara:
            </p>

            {/* Partner Logos Dock — Terlindungi dari watermark latar belakang */}
            <div
              className="inline-flex flex-wrap items-center gap-4 sm:gap-6 px-5 py-3 mb-5 rounded-2xl shadow-xs"
              style={{
                background: 'var(--color-surface-strong)',
                border: '1px solid var(--color-border-default)',
              }}
            >
              {/* Pemerintah Kota Bandung & DKPP */}
              <div className="flex items-center gap-4">
                {GOV_PARTNERS.map(({ href, title, src, alt, h }) => (
                  <a
                    key={src}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={title}
                    className="transition-transform duration-200 hover:scale-105 focus-visible:outline-none"
                    aria-label={alt}
                  >
                    <img src={src} className={`${h} w-auto object-contain`} alt={alt} />
                  </a>
                ))}
              </div>

              {/* Pemisah Halus Antar Instansi */}
              <div className="hidden sm:block h-6 w-[1px]" style={{ background: 'var(--color-border-strong)', opacity: 0.6 }} />

              {/* Universitas Katolik Parahyangan, IF, Data Science, iSustain */}
              <div className="flex items-center gap-4 sm:gap-5">
                {ACADEMIC_PARTNERS.map(({ href, title, src, alt, h }) => (
                  <a
                    key={src}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={title}
                    className="transition-transform duration-200 hover:scale-105 focus-visible:outline-none"
                    aria-label={alt}
                  >
                    <img src={src} className={`${h} w-auto object-contain`} alt={alt} />
                  </a>
                ))}
              </div>
            </div>

            <p
              className="text-xs font-medium"
              style={{ color: 'var(--color-text-muted)' }}
            >
              v3.3.1-beta &mdash; MBG Kota Bandung
            </p>
          </div>

          {/* ── Right: Links ─────────────────────────────────────── */}
          <nav aria-label="Tautan kebijakan dan informasi">
            <ul className="flex flex-col gap-2">
              {FOOTER_LINKS.map(({ id, label }) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => setActiveModal(id)}
                    className="footer-link text-left"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </footer>

      {/* ── Modals ──────────────────────────────────────────────────── */}
      {activeModal && (
        <div
          className="fixed inset-0 z-[999] flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          onClick={(e) => { if (e.target === e.currentTarget) setActiveModal(null); }}
        >
          <div
            className="modal-enter relative w-full max-w-lg space-y-4 p-7"
            style={{
              background: 'var(--color-surface-strong)',
              border: '1px solid var(--color-border-default)',
              borderRadius: '32px',
              boxShadow: '0 24px 64px rgba(0,0,0,0.18)',
            }}
          >
            {/* Close */}
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="absolute top-5 right-5 w-9 h-9 rounded-full flex items-center justify-center transition-colors duration-200"
              style={{
                background: 'var(--color-surface-muted)',
                color: 'var(--color-text-muted)',
              }}
              aria-label="Tutup"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {activeModal === 'privacy' && (
              <>
                <h3
                  id="modal-title"
                  className="text-lg font-bold flex items-center gap-2"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  Kebijakan Data &amp; Privasi
                </h3>
                <div
                  className="text-sm space-y-3 leading-relaxed"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  <p>Sistem Pemantauan MBG Kota Bandung berkomitmen menjaga keamanan data lokasi dan informasi sasaran sekolah.</p>
                  <p>Data geospasial dan statistik sekolah diakses secara terbatas untuk keperluan perencanaan logistik pangan gizi Kota Bandung.</p>
                  <p>Hak akses administrator terlindungi dengan arsitektur berbasis peran (RBAC) dan otentikasi aman.</p>
                  <p>Seluruh integrasi data dikelola bersama oleh DKPP Kota Bandung dan Universitas Katolik Parahyangan.</p>
                </div>
              </>
            )}

            {activeModal === 'docs' && (
              <>
                <h3
                  id="modal-title"
                  className="text-lg font-bold"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  Dokumentasi Sistem MBG
                </h3>
                <div
                  className="text-sm space-y-3 leading-relaxed"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  <p>Platform Geospasial &amp; Logistik Makan Bergizi Gratis (MBG) Kota Bandung menyajikan pemantauan terpadu untuk masyarakat dan instansi pembina.</p>
                  <ul className="list-disc pl-5 space-y-1.5">
                    <li><strong>Peta Interaktif Spasial:</strong> Memetakan sebaran lokasi Sentra Pelayanan Pangan Gizi (SPPG), sekolah penerima manfaat, dan titik rantai pasok lokal.</li>
                    <li><strong>Statistik Program MBG:</strong> Menyajikan transparansi capaian penyaluran porsi makan harian, jumlah sekolah terlayani, dan ringkasan efisiensi rute.</li>
                    <li><strong>Dukungan Pangan Lokal:</strong> Pemantauan sinergi ketahanan pangan mandiri bersama kelompok kebun Buruan SAE dan pasar tradisional se-Kota Bandung.</li>
                  </ul>
                  <div className="pt-2 flex items-center justify-between">
                    <a
                      href={`${API_BASE}/v1/integration/docs`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-blue-600 hover:text-blue-500 hover:underline flex items-center gap-1"
                    >
                      Buka Portal Dokumentasi API &amp; Sandbox OpenAPI &rarr;
                    </a>
                  </div>
                  <p className="text-xs pt-1 font-medium" style={{ color: 'var(--color-text-muted)' }}>
                    Dikembangkan oleh Tim Data Science Informatika (IF) UNPAR untuk DKPP Kota Bandung.
                  </p>
                </div>
              </>
            )}

            {activeModal === 'contact' && (
              <>
                <h3
                  id="modal-title"
                  className="text-lg font-bold"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  Kontak &amp; Informasi Resmi
                </h3>
                <div
                  className="text-sm space-y-4 leading-relaxed"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  <div>
                    <p className="font-semibold text-base" style={{ color: 'var(--color-text-primary)' }}>
                      Dinas Ketahanan Pangan dan Pertanian (DKPP) Kota Bandung
                    </p>
                    <p className="mt-1">Jl. Arjuna No.45, Husen Sastranegara, Kec. Cicendo, Kota Bandung 40174</p>
                    <p className="mt-0.5">
                      Situs resmi:{' '}
                      <a
                        href="https://dkpp-kota.bandung.go.id/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold underline"
                        style={{ color: 'var(--color-brand-primary)' }}
                      >
                        dkpp-kota.bandung.go.id
                      </a>
                    </p>
                  </div>
                  <hr style={{ borderColor: 'var(--color-border-default)' }} />
                  <div>
                    <p className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>Pengembang Platform</p>
                    <p className="mt-0.5">Tim Data Science Informatika (IF) — Universitas Katolik Parahyangan (UNPAR)</p>
                  </div>
                  <a
                    href="https://dkpp-kota.bandung.go.id/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary w-full justify-center text-sm"
                    style={{ display: 'flex' }}
                  >
                    Kunjungi Portal DKPP Kota Bandung
                  </a>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
