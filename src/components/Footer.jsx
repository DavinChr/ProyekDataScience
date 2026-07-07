export default function Footer() {
  return (
    <footer className="max-w-7xl mx-auto py-12 px-6 md:px-12 flex flex-col md:flex-row justify-between items-center gap-8 border-t" id="contact"
      style={{ borderColor: 'var(--border-subtle)' }}>
      <div className="text-center md:text-left">
        <div className="flex items-center justify-center md:justify-start space-x-3 mb-4">
          <img src='images/DKPP.png' className="h-12 w-auto object-contain" alt="DKPP Logo" />
          <span className="font-playfair text-xl tracking-wider font-bold" style={{ color: 'var(--text-primary)' }}>DKPP Kota Bandung</span>
        </div>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>© 2026 Kelompok PRODS MBG - IF UNPAR.</p>
      </div>
      <div className="flex space-x-8 text-xs font-semibold tracking-widest uppercase" style={{ color: 'var(--text-muted)' }}>
        <a style={{ color: 'inherit' }} onMouseEnter={e => e.target.style.color = 'var(--accent-blue)'} onMouseLeave={e => e.target.style.color = 'var(--text-muted)'} href="#">Privacy</a>
        <a style={{ color: 'inherit' }} onMouseEnter={e => e.target.style.color = 'var(--accent-blue)'} onMouseLeave={e => e.target.style.color = 'var(--text-muted)'} href="#">Documentation</a>
        <a style={{ color: 'inherit' }} onMouseEnter={e => e.target.style.color = 'var(--accent-blue)'} onMouseLeave={e => e.target.style.color = 'var(--text-muted)'} href="mailto:prods@unpar.ac.id">Contact Us</a>
      </div>
    </footer>
  );
}