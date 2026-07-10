export default function Hero() {
  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="w-[90%] max-w-7xl mx-auto min-h-[70vh] flex flex-col md:flex-row items-center justify-between gap-12 py-12" id="home">
      <div className="md:w-1/2 space-y-6">
        <h1 className="font-playfair text-5xl md:text-7xl leading-tight" style={{ color: 'var(--text-primary)' }}>
          MBG <span className="text-bgn-green italic block mt-2">Kota Bandung</span>
        </h1>
        <div className="w-24 h-1 bg-bgn-green"></div>
        <p className="text-lg font-light leading-relaxed max-w-lg" style={{ color: 'var(--text-secondary)' }}>
          Makan Bergizi Gratis (MBG) adalah inisiatif strategis pemerintah Kota Bandung untuk memperkuat ketahanan pangan keluarga dan memastikan setiap anak didik mendapatkan asupan nutrisi optimal demi masa depan yang lebih cerah.
        </p>
        <div className="flex space-x-4 pt-4">
          <button 
            onClick={() => scrollTo('mapping')}
            className="px-8 py-3 font-bold rounded-sm transition-all transform hover:-translate-y-1"
            style={{ background: 'var(--accent-blue)', color: '#ffffff' }}>Pelajari Lebih Lanjut</button>
          <button 
            onClick={() => scrollTo('statistics')}
            className="px-8 py-3 font-bold rounded-sm transition-all lihat-data-link border"
            style={{ borderColor: 'var(--border-subtle)' }}>Lihat Data</button>
        </div>
      </div>
      <div className="md:w-1/2 relative group">
        <div className="absolute -inset-4 bg-bgn-green/10 blur-2xl rounded-full group-hover:bg-bgn-green/20 transition-all duration-700"></div>
        <div className="relative rounded-2xl overflow-hidden frame-border p-4">
          <img alt="Representasi Keadilan dan Ketahanan" className="w-full h-auto max-h-[420px] object-cover rounded-xl grayscale hover:grayscale-0 transition-all duration-1000 opacity-60 hover:opacity-100" src='images/MBG Husein.jpeg' />
        </div>
      </div>
    </section>
  );
}