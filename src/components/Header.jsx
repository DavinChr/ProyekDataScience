// Header.jsx — Bilah navigasi atas
// Skip-to-content, semantic <a href="#">, accessible mobile drawer,
// CSS hover (bukan JS onMouseEnter), pill CTA, focus-visible rings.

import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useDataWarehouse } from '../context/DataWarehouse';
import { useAuth } from '../context/AuthContext';

const SunIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707M17.657 17.657l-.707-.707M6.343 6.343l-.707-.707M12 5a7 7 0 100 14A7 7 0 0012 5z" />
  </svg>
);

const MoonIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
  </svg>
);

const NAV_ITEMS = [
  { id: 'home', label: 'Beranda' },
  { id: 'statistics', label: 'Statistik' },
  { id: 'mapping', label: 'Pemetaan' },
  { id: 'layanan', label: 'Layanan Terkait' },
  { id: 'contact', label: 'Kontak' },
];

export default function Header() {
  const { theme, toggleTheme } = useDataWarehouse();
  const { isLoggedIn, logout } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const hamburgerRef = useRef(null);

  // Scroll sentinel — nav transition
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close menu on Escape; return focus to hamburger
  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        hamburgerRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [menuOpen]);

  // Close menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e) => {
      if (!menuRef.current?.contains(e.target) && !hamburgerRef.current?.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menuOpen]);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
  };

  const handleNavClick = (id) => {
    setMenuOpen(false);
    // Smooth scroll handled by href="#id" — this just closes mobile menu
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      {/* ── Skip to main content — first focusable DOM element (WCAG 2.4.1) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-pill focus:font-semibold focus:text-sm"
        style={{
          background: 'var(--color-brand-primary)',
          color: 'var(--color-text-tertiary)',
          borderRadius: 'var(--radius-md)',
        }}
      >
        Lompat ke konten utama
      </a>

      <header
        className={`fixed top-0 w-full z-50 transition-[background,padding,border,box-shadow] ease-out ${scrolled
            ? 'glass-header py-3 shadow-sm border-b'
            : 'bg-transparent py-5'
          }`}
        style={scrolled ? { borderColor: 'var(--color-border-default)' } : {}}
      >
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between gap-4">

          {/* ── Brand Identity ──────────────────────────────────────── */}
          <div className="flex-shrink-0">
            <a
              href="#home"
              onClick={(e) => { e.preventDefault(); handleNavClick('home'); }}
              className="flex items-center gap-3 group focus-visible:outline-none"
              aria-label="SKB GEO MBG — Kembali ke beranda"
              style={{ '--tw-ring-color': 'transparent' }}
            >
              <img
                src="/images/KotaBandung.png"
                alt="Logo Kota Bandung"
                className="w-11 h-11 object-contain transition-transform duration-300 group-hover:scale-105"
                width="44" height="44"
              />
              <div className="flex flex-col text-left leading-none">
                <span
                  className="text-[17px] font-bold tracking-tight transition-colors duration-300 group-hover:text-[var(--color-brand-accent)]"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  SKB GEO MBG
                </span>
                <span
                  className="text-[11px] font-semibold tracking-wider mt-0.5"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  Kota Bandung
                </span>
              </div>
            </a>
          </div>

          {/* ── Desktop Navigation ──────────────────────────────────── */}
          <nav
            className="hidden md:flex items-center gap-1"
            aria-label="Navigasi utama"
          >
            {NAV_ITEMS.map(({ id, label }) => (
              <a
                key={id}
                href={`#${id}`}
                onClick={(e) => { e.preventDefault(); handleNavClick(id); }}
                className="nav-link px-4 py-2 rounded-full text-sm font-semibold hover:bg-[var(--color-surface-muted)] transition-all duration-300"
              >
                {label}
              </a>
            ))}
          </nav>

          {/* ── Right: Controls ─────────────────────────────────────── */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 hover:scale-105"
              style={{
                background: 'var(--color-surface-muted)',
                border: '1px solid var(--color-border-default)',
                color: 'var(--color-text-primary)',
              }}
              aria-label={theme === 'light' ? 'Aktifkan mode gelap' : 'Aktifkan mode terang'}
            >
              {theme === 'light' ? <MoonIcon /> : <SunIcon />}
            </button>

            {isLoggedIn && (
              <>
                {/* Admin pill */}
                <Link
                  to="/admin"
                  className="hidden md:inline-flex btn btn-primary text-sm"
                  style={{ padding: '8px 20px' }}
                >
                  Dasbor Admin
                </Link>
                {/* Logout — outline danger */}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="hidden md:inline-flex btn btn-outline text-sm"
                  style={{
                    borderColor: 'rgba(220,38,38,0.35)',
                    color: 'var(--color-status-error)',
                    padding: '8px 16px',
                  }}
                  aria-label="Keluar dari akun admin"
                >
                  Keluar
                </button>
              </>
            )}

            {/* Hamburger ── mobile only */}
            <button
              ref={hamburgerRef}
              type="button"
              onClick={() => setMenuOpen((p) => !p)}
              className="md:hidden w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300"
              style={{
                background: 'var(--color-surface-muted)',
                border: '1px solid var(--color-border-default)',
                color: 'var(--color-text-primary)',
              }}
              aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d={menuOpen ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'} />
              </svg>
            </button>
          </div>
        </div>

        {/* ── Mobile Menu Drawer ───────────────────────────────────── */}
        {menuOpen && (
          <div
            id="mobile-menu"
            ref={menuRef}
            role="dialog"
            aria-label="Menu navigasi mobile"
            className="md:hidden mx-4 mt-2 rounded-[20px] overflow-hidden"
            style={{
              background: 'var(--color-surface-strong)',
              border: '1px solid var(--color-border-default)',
              boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
              animation: 'slideInUp 0.22s var(--ease-ui) forwards',
            }}
          >
            <nav className="p-4 space-y-1" aria-label="Navigasi mobile">
              {NAV_ITEMS.map(({ id, label }) => (
                <a
                  key={id}
                  href={`#${id}`}
                  onClick={(e) => { e.preventDefault(); handleNavClick(id); }}
                  className="flex w-full px-4 py-3 rounded-xl text-sm font-semibold transition-colors duration-200"
                  style={{ color: 'var(--color-text-primary)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--color-surface-muted)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                >
                  {label}
                </a>
              ))}
            </nav>

            {isLoggedIn && (
              <div className="px-4 pb-4 space-y-2">
                <div style={{ height: '1px', background: 'var(--color-border-default)' }} />
                <Link
                  to="/admin"
                  className="btn btn-primary w-full justify-center text-sm mt-2"
                  style={{ display: 'flex' }}
                >
                  Dasbor Admin
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn btn-outline w-full justify-center text-sm"
                  style={{
                    display: 'flex',
                    borderColor: 'rgba(220,38,38,0.35)',
                    color: 'var(--color-status-error)',
                  }}
                >
                  Keluar
                </button>
              </div>
            )}
          </div>
        )}
      </header>
    </>
  );
}
