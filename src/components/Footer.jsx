export default function Footer() {
  return (
    <footer className="max-w-7xl mx-auto py-12 px-6 md:px-12 flex flex-col md:flex-row justify-between items-center gap-8 border-t" id="contact"
      style={{ borderColor: 'var(--border-subtle)' }}>
      <div className="text-center md:text-left">
        <div className="flex items-center justify-center md:justify-start space-x-3 mb-4">
          <img src='images/DKPP.png' className="h-12 w-auto object-contain" alt="DKPP Logo" />
          <img src='images/KotaBandung.png' className="h-12 w-auto object-contain" alt="Kota Bandung Logo" />
          <img src='images/Center for DS and AI.png' className="h-12 w-auto object-contain" alt="Center for DS and AI Logo" />
          <img src='images/Sustain.png' className="h-12 w-auto object-contain" alt="Sustain Logo" />
          <span className="font-playfair text-xl tracking-wider font-bold" style={{ color: 'var(--text-primary)' }}>DKPP Kota Bandung</span>
        </div>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>© 2026 Kelompok PRODS MBG - IF UNPAR.</p>
        <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>v2.0.0-demo</p>
      </div>
      <div className="flex space-x-8 text-xs font-semibold tracking-widest uppercase">
        <a className="footer-link" href="#">Privacy</a>
        <a className="footer-link" href="#">Documentation</a>
        <a className="footer-link" href="mailto:prods@unpar.ac.id">Contact Us</a>
      </div>
    </footer>
  );
}