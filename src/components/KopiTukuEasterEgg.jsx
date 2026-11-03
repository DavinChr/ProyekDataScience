// Komponen Easter Egg — Landing page "Dapur Data" bergaya Kopi Tuku tapi beridentitas tim Data Science UNPAR
// Dipanggil saat user klik kata "Kerja" di Footer sebanyak 10x dalam 3 detik

import React, { useState, useEffect } from 'react';

/* ─── DATA ─────────────────────────────────────────────────────────────────── */

const TEAM = [
  { name: 'Davin', image: '/easter-egg/team/Ilus2.jpg', emoji: '🧑‍💻', color: '#D4851A', rotation: '-4deg', delay: '0ms' },
  { name: 'Cleon', image: '/easter-egg/team/Ilus3.jpg', emoji: '👨‍💻', color: '#3A6B4C', rotation: '3deg', delay: '100ms' },
  { name: 'Livia', image: '/easter-egg/team/Ilus1.jpg', emoji: '👩‍💻', color: '#8B3A1E', rotation: '-2deg', delay: '200ms' },
  { name: 'Ethan', image: '/easter-egg/team/Ilus4.jpg', emoji: '🧑‍💻', color: '#2C5282', rotation: '5deg', delay: '300ms' },
];

const MENTORS = [
  { name: 'Prof. Vero', emoji: '👩‍🏫', color: '#553C7B', rotation: '-3deg',   delay: '0ms' },
  { name: 'Ko Kris',    emoji: '👨‍🏫', color: '#0F766E', rotation: '3deg',    delay: '80ms' },
  { name: 'Ko Aldo',    emoji: '👨‍🏫', color: '#2D5016', rotation: '-2deg',   delay: '160ms' },
  { name: 'Ko Sam',     emoji: '🧑‍🏫', color: '#1E3A8A', rotation: '2.5deg',  delay: '240ms' },
  { name: 'Ci Magda',   emoji: '👩‍🏫', color: '#9B2C2C', rotation: '-3.5deg', delay: '320ms' },
];

const TABS = ['FRONTEND', 'BACKEND', 'ANALISIS', 'DEPLOY'];

const TECH = {
  FRONTEND: [
    ['⚛️', 'React + Vite'],
    ['🎨', 'TailwindCSS'],
    ['🗺️', 'Leaflet.js'],
    ['📊', 'Recharts'],
    ['🔀', 'React Router'],
    ['✨', 'Glassmorphism UI'],
  ],
  BACKEND: [
    ['🟢', 'Node.js + Express'],
    ['🐘', 'PostgreSQL'],
    ['📍', 'PostGIS'],
    ['🔐', 'JWT Auth'],
    ['📋', 'RBAC System'],
    ['📡', 'REST API'],
  ],
  ANALISIS: [
    ['🐍', 'Python'],
    ['🐼', 'Pandas'],
    ['📓', 'Jupyter Notebook'],
    ['🌍', 'GeoJSON'],
    ['🛣️', 'OpenRouteService'],
    ['📈', 'Spatial Analysis'],
  ],
  DEPLOY: [
    ['🚂', 'Railway'],
    ['☁️', 'Cloudflare'],
    ['⚡', 'Neon DB'],
    ['🐙', 'GitHub'],
    ['🔧', 'PM2'],
    ['📄', 'OpenAPI Spec'],
  ],
};

const LAB_NOTES = [
  { title: 'SEKOLAH\nDIPETAKAN', value: '300+', emoji: '🏫', bg: '#8B3A1E', rot: '-3deg' },
  { title: 'JAM\nNGODING', value: '∞', emoji: '⌛', bg: '#D4851A', rot: '2.5deg' },
  { title: 'STRESS\nLEVEL', value: 'MAKSIMAL', emoji: '🤯', bg: '#8B2635', rot: '-1.5deg' },
  { title: 'BUG FOUND\n> FIXED', value: 'SELALU', emoji: '🐛', bg: '#2C5282', rot: '3.5deg' },
];

const INJECTED_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Permanent+Marker&family=Space+Mono:ital,wght@0,400;0,700;1,400&display=swap');

  @keyframes tukuWave {
    0%,100% { transform: rotate(0deg); }
    20%      { transform: rotate(18deg); }
    60%      { transform: rotate(-8deg); }
  }
  @keyframes tukuSlideUp {
    from { opacity: 0; transform: translateY(32px); }
    to   { opacity: 1; transform: translateY(0); }
  }

  .tuku-close-btn {
    position: fixed; top: 18px; right: 22px; z-index: 10001;
    width: 44px; height: 44px; border-radius: 50%;
    border: 2px solid rgba(255,255,255,0.55);
    background: rgba(14,14,30,0.45);
    backdrop-filter: blur(10px);
    color: white; font-size: 18px; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    font-family: 'Space Mono', monospace;
    transition: all 0.22s ease;
  }
  .tuku-close-btn:hover {
    background: white; color: #1E1E2E;
    transform: scale(1.12) rotate(90deg);
    border-color: white;
  }

  .tuku-tab-btn {
    font-family: 'Permanent Marker', cursive;
    padding: 10px 16px;
    border: 2px solid #1E1E2E;
    margin-right: -2px;
    background: transparent;
    cursor: pointer;
    font-size: 12px;
    letter-spacing: 1px;
    color: #1E1E2E;
    transition: background 0.18s ease, color 0.18s ease;
  }
  .tuku-tab-btn:hover:not(.tuku-tab-active) { background: rgba(212,133,26,0.2); }
  .tuku-tab-active {
    background: #EE9628 !important;
    color: white !important;
    border-color: #EE9628 !important;
    position: relative; z-index: 1;
  }

  .tuku-back-btn {
    margin-top: 40px;
    font-family: 'Permanent Marker', cursive;
    font-size: 15px; padding: 14px 44px;
    background: #EE9628; border: none; color: white;
    cursor: pointer; letter-spacing: 2px; border-radius: 3px;
    transition: all 0.22s ease; display: inline-block;
  }
  .tuku-back-btn:hover {
    transform: translateY(-3px);
    box-shadow: 0 10px 28px rgba(238,150,40,0.45);
  }
`;

/* ─── PERSON CARD ─────────────────────────────────────────────────────────── */

function PersonCard({ person }) {
  const [hovered, setHovered] = useState(false);
  const [imgError, setImgError] = useState(false);

  return (
    <div
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        animation: 'tukuSlideUp 0.55s ease both',
        animationDelay: person.delay,
      }}
    >
      <div
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          width: '130px', height: '160px', borderRadius: '6px',
          background: `linear-gradient(145deg, ${person.color}, ${person.color}cc)`,
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          border: '5px solid white',
          boxShadow: hovered
            ? '0 22px 50px rgba(0,0,0,0.28), 0 0 0 2px rgba(238,150,40,0.5)'
            : '0 7px 20px rgba(0,0,0,0.2)',
          transform: hovered
            ? 'rotate(0deg) scale(1.1) translateY(-12px)'
            : `rotate(${person.rotation}) scale(1)`,
          transition: 'all 0.32s cubic-bezier(0.34,1.56,0.64,1)',
          position: 'relative', overflow: 'hidden',
          cursor: 'default', flexShrink: 0,
        }}
      >
        {person.image && !imgError ? (
          <img
            src={person.image}
            alt={person.name}
            onError={() => setImgError(true)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center top',
              display: 'block',
              transition: 'transform 0.35s ease',
              transform: hovered ? 'scale(1.08)' : 'scale(1)',
            }}
          />
        ) : (
          <div style={{ fontSize: '60px', lineHeight: 1, pointerEvents: 'none' }}>
            {person.emoji}
          </div>
        )}

        {/* Slide-up name tooltip on hover */}
        <div
          style={{
            position: 'absolute', bottom: 0, left: 0, right: 0,
            background: 'rgba(14,14,30,0.92)',
            padding: '9px 0',
            transform: hovered ? 'translateY(0)' : 'translateY(100%)',
            transition: 'transform 0.22s ease',
            textAlign: 'center',
            fontFamily: '"Permanent Marker", cursive',
            fontSize: '13px', color: 'white', letterSpacing: '1px',
            pointerEvents: 'none',
            zIndex: 10,
          }}
        >
          {person.name}
        </div>

        {/* Small pin decoration */}
        <div style={{
          position: 'absolute', top: '7px', right: '7px',
          width: '8px', height: '8px', borderRadius: '50%',
          background: 'rgba(255,255,255,0.75)',
          boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
          zIndex: 10,
        }} />
      </div>
    </div>
  );
}

/* ─── LAB NOTE CARD ──────────────────────────────────────────────────────── */

function LabNoteCard({ note }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: note.bg, color: 'white',
        padding: '24px 18px', width: '175px', minHeight: '185px',
        transform: hovered ? 'rotate(0deg) scale(1.06)' : `rotate(${note.rot})`,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: '10px',
        boxShadow: hovered ? '6px 10px 32px rgba(0,0,0,0.38)' : '4px 6px 22px rgba(0,0,0,0.3)',
        fontFamily: '"Permanent Marker", cursive', flexShrink: 0,
        borderRadius: '2px', cursor: 'default',
        transition: 'transform 0.28s ease, box-shadow 0.28s ease',
      }}
    >
      <div style={{ fontSize: '34px' }}>{note.emoji}</div>
      <div style={{ fontSize: '11px', textAlign: 'center', lineHeight: 1.45, opacity: 0.9, whiteSpace: 'pre-line' }}>
        {note.title}
      </div>
      <div style={{ fontSize: '26px', textAlign: 'center', lineHeight: 1.2 }}>
        {note.value}
      </div>
    </div>
  );
}

/* ─── MAIN COMPONENT ─────────────────────────────────────────────────────── */

export default function KopiTukuEasterEgg({ onClose }) {
  const [activeTab, setActiveTab] = useState('FRONTEND');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setVisible(true));
    document.body.style.overflow = 'hidden';
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = '';
    };
  }, []);

  const handleClose = () => {
    setVisible(false);
    setTimeout(onClose, 360);
  };

  return (
    <>
      <style>{INJECTED_CSS}</style>

      {/* Full-screen overlay */}
      <div
        style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          overflowY: 'auto', background: '#F0EAE1',
          fontFamily: '"Space Mono", monospace',
          opacity: visible ? 1 : 0,
          transform: visible ? 'scale(1)' : 'scale(0.96)',
          transition: 'opacity 0.36s ease, transform 0.36s ease',
        }}
      >
        {/* Close button */}
        <button className="tuku-close-btn" onClick={handleClose} title="Tutup">✕</button>

        {/* ── NAVBAR ── */}
        <nav style={{
          position: 'sticky', top: 0, zIndex: 100,
          background: '#1E1E2E', padding: '0 48px',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          height: '62px', boxShadow: '0 2px 20px rgba(0,0,0,0.35)',
        }}>
          <span style={{ fontFamily: '"Permanent Marker", cursive', fontSize: '22px', color: 'white', letterSpacing: '2px' }}>
            💻 DAPUR DATA
          </span>
          <div style={{ display: 'flex', gap: '32px' }}>
            {['ABOUT', 'STACK', 'TEAM', 'LAB NOTES'].map(link => (
              <span key={link} style={{ fontFamily: '"Permanent Marker", cursive', fontSize: '12px', color: 'rgba(255,255,255,0.72)', letterSpacing: '2px', cursor: 'default' }}>
                {link}
              </span>
            ))}
          </div>
        </nav>

        {/* ── HERO ── */}
        <section style={{
          minHeight: '90vh', background: '#F0EAE1',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          textAlign: 'center', padding: '64px 24px',
          position: 'relative', overflow: 'hidden',
        }}>
          {/* Blueprint grid */}
          <div style={{
            position: 'absolute', inset: 0, pointerEvents: 'none',
            backgroundImage:
              'linear-gradient(rgba(30,30,46,0.055) 1px, transparent 1px),' +
              'linear-gradient(90deg, rgba(30,30,46,0.055) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }} />

          {/* Waving / melting emoji */}
          <div style={{
            fontSize: '96px', lineHeight: 1, marginBottom: '14px',
            display: 'inline-block',
            animation: 'tukuWave 2.2s ease-in-out infinite',
            transformOrigin: 'bottom right',
            position: 'relative', zIndex: 1,
          }}>🫠</div>

          {/* OOPS 404 pill badge */}
          <div style={{
            background: '#EE9628', color: '#1E1E2E',
            fontFamily: '"Permanent Marker", cursive',
            fontSize: '13px', letterSpacing: '2px',
            padding: '4px 16px', borderRadius: '4px',
            marginBottom: '14px', transform: 'rotate(-2deg)',
            boxShadow: '3px 3px 0px #1E1E2E',
            border: '2px solid #1E1E2E',
            position: 'relative', zIndex: 1, display: 'inline-block'
          }}>
            ⚠️ OOPS! 404 : REALITY NOT FOUND
          </div>

          <h1 style={{
            fontFamily: '"Permanent Marker", cursive',
            fontSize: 'clamp(36px, 7vw, 76px)',
            color: '#1E1E2E', lineHeight: 1.1,
            maxWidth: '700px', position: 'relative', zIndex: 1,
          }}>
            OOPS! 404<br />SALAH KAMAR, KAWAN!
          </h1>

          <div style={{
            marginTop: '20px', maxWidth: '520px',
            position: 'relative', zIndex: 1,
          }}>
            <p style={{
              fontFamily: '"Permanent Marker", cursive',
              fontSize: 'clamp(14px, 2.5vw, 17px)',
              color: '#8B3A1E',
              lineHeight: 1.5,
              background: 'rgba(238,150,40,0.15)',
              border: '2px dashed #8B3A1E',
              borderRadius: '6px',
              padding: '12px 18px',
              transform: 'rotate(-0.8deg)',
              margin: '0 auto 18px auto',
            }}>
              “Niat hati cari pengalaman, yang dapet malah asam lambung dan tagihan.”
            </p>

            <p style={{
              fontFamily: '"Space Mono", monospace',
              fontSize: '13px', color: '#5a5a6a',
              lineHeight: 1.8,
            }}>
              Selamat! Kamu berhasil klik{' '}
              <span style={{ color: '#D4851A', fontWeight: 700 }}>"Kerja"</span>{' '}
              10 kali berturut-turut.<br />
              Bukannya dapet lowongan kerja, kamu malah nyasar ke markas rahasia Tim Data Science × UNPAR × DKPP Bandung 🎉
            </p>
          </div>

          <div style={{ marginTop: '30px', display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center', position: 'relative', zIndex: 1 }}>
            {['React', 'Node.js', 'PostgreSQL', 'Python', 'PostGIS'].map(tag => (
              <span key={tag} style={{ background: '#1E1E2E', color: '#EE9628', fontFamily: '"Permanent Marker", cursive', fontSize: '11px', padding: '6px 15px', borderRadius: '3px', letterSpacing: '1px' }}>
                {tag}
              </span>
            ))}
          </div>
        </section>

        {/* ── TECH STACK SECTION ── */}
        <section style={{ background: '#C2B28E', padding: '72px 48px' }}>
          <div style={{ maxWidth: '960px', margin: '0 auto', display: 'flex', gap: '52px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
            {/* Left panel */}
            <div style={{
              flex: '0 0 300px', background: '#1E1E2E', borderRadius: '4px',
              minHeight: '280px', display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center', padding: '36px', gap: '16px',
            }}>
              <div style={{ fontSize: '52px', letterSpacing: '-4px' }}>💻🖥️📊</div>
              <div style={{ fontFamily: '"Permanent Marker", cursive', fontSize: '22px', color: '#EE9628', letterSpacing: '2px', textAlign: 'center', lineHeight: 1.35 }}>
                DATA SCIENCE<br />STACK LINE
              </div>
              <div style={{ fontFamily: '"Space Mono", monospace', fontSize: '10px', color: 'rgba(255,255,255,0.38)', letterSpacing: '1px', textAlign: 'center' }}>
                100% Arabica Collaborative Stack<br />Built with ☕ in Bandung, IDN
              </div>
            </div>

            {/* Right: tabs + grid */}
            <div style={{ flex: 1, minWidth: '260px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', marginBottom: '22px' }}>
                {TABS.map(tab => (
                  <button
                    key={tab}
                    className={`tuku-tab-btn${activeTab === tab ? ' tuku-tab-active' : ''}`}
                    onClick={() => setActiveTab(tab)}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
                {TECH[activeTab].map(([icon, name]) => (
                  <div key={name} style={{ display: 'flex', alignItems: 'center', gap: '9px', padding: '12px 6px', borderBottom: '1px dashed rgba(30,30,46,0.28)', fontFamily: '"Space Mono", monospace', fontSize: '11px', color: '#1E1E2E' }}>
                    <span style={{ fontSize: '15px', flexShrink: 0 }}>{icon}</span>
                    <span>{name}</span>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: '18px', fontFamily: '"Permanent Marker", cursive', fontSize: '11px', color: 'rgba(30,30,46,0.48)', letterSpacing: '1px' }}>
                100% Open Source & Collaborative
              </div>
            </div>
          </div>
        </section>

        {/* ── TEAM + MENTOR SECTION ── */}
        <section style={{ background: '#F0EAE1', padding: '84px 48px' }}>
          <div style={{ maxWidth: '960px', margin: '0 auto' }}>
            <h2 style={{ fontFamily: '"Permanent Marker", cursive', fontSize: 'clamp(22px, 4vw, 44px)', color: '#1E1E2E', lineHeight: 1.2, marginBottom: '8px' }}>
              STARTED AS GROUPMATES,<br />GREW INTO SQUAD
            </h2>
            <p style={{ fontFamily: '"Space Mono", monospace', fontSize: '11px', color: '#999', marginBottom: '48px', letterSpacing: '2px' }}>
              {'<< HOVER UNTUK KENALAN >>'}
            </p>

            <div style={{ display: 'flex', gap: '24px 28px', flexWrap: 'wrap', marginBottom: '60px', alignItems: 'center' }}>
              {TEAM.map(person => <PersonCard key={person.name} person={person} />)}
            </div>

            <div style={{ borderTop: '2px dashed rgba(30,30,46,0.18)', margin: '0 0 52px' }} />

            <h3 style={{ fontFamily: '"Permanent Marker", cursive', fontSize: 'clamp(18px, 3vw, 28px)', color: '#1E1E2E', marginBottom: '8px', letterSpacing: '1px' }}>
              DIBIMBING OLEH YANG TERBAIK
            </h3>
            <p style={{ fontFamily: '"Space Mono", monospace', fontSize: '11px', color: '#999', marginBottom: '38px', letterSpacing: '2px' }}>
              {'<< MENTOR & DOSEN >>'}
            </p>
            <div style={{ display: 'flex', gap: '24px 28px', flexWrap: 'wrap', alignItems: 'center' }}>
              {MENTORS.map(person => <PersonCard key={person.name} person={person} />)}
            </div>
          </div>
        </section>

        {/* ── LAB NOTES (Corkboard) ── */}
        <section style={{
          background: '#6B5440', padding: '72px 48px',
          backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 14px, rgba(0,0,0,0.04) 14px, rgba(0,0,0,0.04) 28px)',
        }}>
          <div style={{ maxWidth: '960px', margin: '0 auto' }}>
            <div style={{ display: 'inline-flex', gap: '16px', alignItems: 'center', background: 'white', padding: '6px 22px', transform: 'rotate(-1.2deg)', boxShadow: '3px 4px 14px rgba(0,0,0,0.25)', marginBottom: '48px' }}>
              <span style={{ fontFamily: '"Permanent Marker", cursive', fontSize: '28px', color: '#1E1E2E', letterSpacing: '2px' }}>LAB NOTES</span>
              <span style={{ fontFamily: '"Space Mono", monospace', fontSize: '11px', color: '#888' }}>THE TEAM'S ARCHIVES</span>
            </div>
            <div style={{ display: 'flex', gap: '28px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
              {LAB_NOTES.map((note, i) => <LabNoteCard key={i} note={note} />)}
            </div>
          </div>
        </section>

        {/* ── FOOTER ── */}
        <section style={{ background: '#1E1E2E', padding: '72px 48px', textAlign: 'center' }}>
          <div style={{ fontSize: '30px', marginBottom: '24px', letterSpacing: '-2px' }}>🏛️ 📡 🗺️ 💻 ☕ 📊</div>
          <div style={{ fontFamily: '"Permanent Marker", cursive', fontSize: 'clamp(20px, 4vw, 44px)', color: 'white', lineHeight: 1.3, letterSpacing: '2px' }}>
            BORN FROM A DEADLINE,<br />GROWN BY THE TEAM.
          </div>
          <p style={{ fontFamily: '"Space Mono", monospace', fontSize: '11px', color: 'rgba(255,255,255,0.32)', marginTop: '16px', letterSpacing: '2px' }}>
            Data Science × Informatika UNPAR × DKPP Kota Bandung — 2024/2025
          </p>
          <p style={{ fontFamily: '"Space Mono", monospace', fontSize: '11px', color: 'rgba(255,255,255,0.2)', marginTop: '6px', letterSpacing: '1px', fontStyle: 'italic' }}>
            Davin · Cleon · Livia · Ethan — dibimbing Prof. Vero · Ko Kris · Ko Aldo · Ko Sam · Ci Magda
          </p>
          <button className="tuku-back-btn" onClick={handleClose}>KEMBALI KE DUNIA NYATA →</button>
        </section>
      </div>
    </>
  );
}
