import React, { useState, useEffect } from 'react';
import { useDataWarehouse } from '../context/DataWarehouse';
import { useAuth } from '../context/AuthContext';

const SunIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707M17.657 17.657l-.707-.707M6.343 6.343l-.707-.707M12 5a7 7 0 100 14A7 7 0 0012 5z" />
  </svg>
);
const MoonIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
  </svg>
);

const LogoutIcon = () => (
  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
  </svg>
);

const NAV_ITEMS = [
  { id: 'home', label: 'Beranda' },
  { id: 'statistics', label: 'Statistik' },
  { id: 'mapping', label: 'Pemetaan' },
  { id: 'contact', label: 'Kontak' },
];

export default function Header() {
  const { theme, toggleTheme } = useDataWarehouse();
  const { isLoggedIn, logout } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setMenuOpen(false);
  };

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
  };

  return (
    <header
      className={`fixed top-0 w-full z-50 transition-all duration-400 ${scrolled ? 'glass-header py-3 shadow-md border-b border-[var(--border-subtle)]' : 'bg-transparent py-5'
        }`}
    >
      <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">

        {/* Logo */}
        <button onClick={() => scrollTo('home')} className="flex items-center gap-3 group">
          <img src='images/DKPP.png' className="h-10 w-auto object-contain" alt="DKPP Logo" />
          <img src='images/KotaBandung.png' className="h-10 w-auto object-contain" alt="Kota Bandung Logo" />
          <img src='images/Center for DS and AI.png' className="h-10 w-auto object-contain" alt="Center for DS and AI Logo" />
          <img src='images/Sustain.png' className="h-10 w-auto object-contain" alt="Sustain Logo" />
        </button>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-8">
          {NAV_ITEMS.map(({ id, label }) => (
            <button key={id} onClick={() => scrollTo(id)}
              className="text-sm font-black uppercase tracking-widest transition-colors"
              style={{ color: scrolled ? 'var(--text-primary)' : 'var(--text-muted)' }}
              onMouseEnter={e => e.target.style.color = 'var(--gold)'}
              onMouseLeave={e => e.target.style.color = scrolled ? 'var(--text-primary)' : 'var(--text-muted)'}>
              {label}
            </button>
          ))}
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-3">
          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            className="w-9 h-9 rounded-full flex items-center justify-center transition-all"
            style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          >
            {theme === 'light' ? <MoonIcon /> : <SunIcon />}
          </button>

          {/* Conditional: Admin link or Login button */}
          {isLoggedIn ? (
            <>
              {/* Admin Dashboard link */}
              <a href="#/admin"
                className="hidden md:flex items-center gap-1.5 px-4 py-2 rounded-full text-[11px] font-bold uppercase tracking-wider transition-all"
                style={{
                  background: 'var(--accent-blue)', color: '#FFFFFF',
                }}
                onMouseEnter={e => e.currentTarget.style.opacity = '0.85'}
                onMouseLeave={e => e.currentTarget.style.opacity = '1'}>
                Admin
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                </svg>
              </a>
              {/* Logout button */}
              <button
                onClick={handleLogout}
                className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-full text-[11px] font-bold uppercase tracking-wider transition-all"
                style={{
                  background: 'transparent',
                  border: '1px solid rgba(239,68,68,0.3)',
                  color: '#F87171',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = 'rgba(239,68,68,0.1)';
                  e.currentTarget.style.borderColor = 'rgba(239,68,68,0.5)';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.borderColor = 'rgba(239,68,68,0.3)';
                }}
                title="Logout dari Admin">
                <LogoutIcon />
                Logout
              </button>
            </>
          ) : (
            /* Login button */
            <a href="#/login"
              className="hidden md:flex items-center gap-1.5 px-5 py-2.5 rounded-full text-[11px] font-bold uppercase tracking-wider transition-all shadow-md"
              style={{
                background: 'var(--accent-blue)',
                border: '1px solid var(--accent-blue)',
                color: '#FFFFFF',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.background = 'var(--gold)';
                e.currentTarget.style.borderColor = 'var(--gold)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = 'var(--accent-blue)';
                e.currentTarget.style.borderColor = 'var(--accent-blue)';
              }}>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
              </svg>
              Login
            </a>
          )}

          {/* Mobile hamburger */}
          <button onClick={() => setMenuOpen(p => !p)}
            className="md:hidden w-9 h-9 rounded-full flex items-center justify-center"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d={menuOpen ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'} />
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden px-6 pt-2 pb-4 space-y-1 glass-card mx-4 mt-2 rounded-2xl">
          {NAV_ITEMS.map(({ id, label }) => (
            <button key={id} onClick={() => scrollTo(id)}
              className="w-full text-left px-4 py-2.5 rounded-xl text-sm font-bold transition-colors"
              style={{ color: 'var(--text-primary)' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
              {label}
            </button>
          ))}

          {isLoggedIn ? (
            <>
              <a href="#/admin"
                className="block w-full text-center py-2.5 rounded-xl text-sm font-bold mt-2"
                style={{ background: 'var(--accent-blue)', color: '#FFFFFF' }}>
                Admin Dashboard
              </a>
              <button
                onClick={handleLogout}
                className="w-full text-center py-2.5 rounded-xl text-sm font-bold mt-1"
                style={{
                  background: 'transparent',
                  border: '1px solid rgba(239,68,68,0.3)',
                  color: '#F87171',
                }}>
                Logout
              </button>
            </>
          ) : (
            <a href="#/login"
              className="block w-full text-center py-2.5 rounded-xl text-sm font-bold mt-2"
              style={{
                background: 'transparent',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
              }}>
              Login Admin
            </a>
          )}
        </div>
      )}
    </header>
  );
}