// Mapping kategori → subkategori komoditas Buruan SAE Kota Bandung
// Setiap subkategori punya array `keywords` untuk fuzzy matching ke data komoditas

export const KATEGORI_KOMODITAS = [
  {
    nama: 'Sayuran Daun',
    subkategori: [
      { nama: 'Kangkung', keywords: ['kangkung'] },
      { nama: 'Pakcoy', keywords: ['pakcoy', 'pak coy'] },
      { nama: 'Bayam', keywords: ['bayam'] },
      { nama: 'Caisim', keywords: ['caisim'] },
      { nama: 'Selada', keywords: ['selada', 'lettuce', 'romaine', 'romain'] },
      { nama: 'Sawi', keywords: ['sawi'] },
      { nama: 'Kailan', keywords: ['kailan'] },
      { nama: 'Kale', keywords: ['kale'] },
      { nama: 'Seledri', keywords: ['seledri'] },
      { nama: 'Kemangi', keywords: ['kemangi'] },
      { nama: 'Pagoda', keywords: ['pagoda'] },
      { nama: 'Samhong', keywords: ['samhong'] },
      { nama: 'Pandan', keywords: ['pandan'] },
      { nama: 'Daun Bawang', keywords: ['daun bawang', 'bawang daun'] },
      { nama: 'Kucai', keywords: ['kucai'] },
      { nama: 'Genjer', keywords: ['genjer'] },
      { nama: 'Daun Katuk', keywords: ['daun katuk'] },
      { nama: 'Serai', keywords: ['serai'] },
    ]
  },
  {
    nama: 'Sayuran Buah',
    subkategori: [
      { nama: 'Timun', keywords: ['timun', 'kentimun', 'mentimun', 'kyuri'] },
      { nama: 'Terong', keywords: ['terong'] },
      { nama: 'Cabai', keywords: ['cabai', 'cabe'] },
      { nama: 'Tomat', keywords: ['tomat'] },
      { nama: 'Pare', keywords: ['pare', 'paria'] },
      { nama: 'Oyong', keywords: ['oyong'] },
      { nama: 'Labu', keywords: ['labu'] },
      { nama: 'Buncis', keywords: ['buncis'] },
      { nama: 'Kacang Panjang', keywords: ['kacang panjang'] },
      { nama: 'Paprika', keywords: ['paprika'] },
      { nama: 'Okra', keywords: ['okra'] },
      { nama: 'Jagung', keywords: ['jagung'] },
      { nama: 'Brokoli', keywords: ['brokoli'] },
      { nama: 'Kembang Kol', keywords: ['kembang kol', 'bunga kol'] },
      { nama: 'Kubis', keywords: ['kubis'] },
      { nama: 'Wortel', keywords: ['wortel'] },
      { nama: 'Lobak', keywords: ['lobak'] },
      { nama: 'Zukini', keywords: ['zukini'] },
      { nama: 'Edamame', keywords: ['edamame'] },
      { nama: 'Leunca', keywords: ['leunca'] },
      { nama: 'Kecipir', keywords: ['kecipir'] },
    ]
  },
  {
    nama: 'Bawang & Umbi',
    subkategori: [
      { nama: 'Bawang Merah', keywords: ['bawang merah'] },
      { nama: 'Bawang Putih', keywords: ['bawang putih'] },
      { nama: 'Bawang Bombay', keywords: ['bawang bombay'] },
      { nama: 'Singkong', keywords: ['singkong'] },
      { nama: 'Ubi Jalar', keywords: ['ubi jalar'] },
      { nama: 'Ubi Ungu', keywords: ['ubi ungu'] },
      { nama: 'Talas', keywords: ['talas'] },
      { nama: 'Bengkuang', keywords: ['bengkuang'] },
      { nama: 'Jahe', keywords: ['jahe'] },
      { nama: 'Kunyit', keywords: ['kunyit'] },
      { nama: 'Lengkuas', keywords: ['lengkuas'] },
      { nama: 'Kencur', keywords: ['kencur'] },
      { nama: 'Temulawak', keywords: ['temulawak'] },
    ]
  },
  {
    nama: 'Buah',
    subkategori: [
      { nama: 'Pisang', keywords: ['pisang'] },
      { nama: 'Mangga', keywords: ['mangga'] },
      { nama: 'Pepaya', keywords: ['pepaya'] },
      { nama: 'Alpukat', keywords: ['alpukat'] },
      { nama: 'Markisa', keywords: ['markisa'] },
      { nama: 'Jeruk', keywords: ['jeruk', 'lemon'] },
      { nama: 'Jambu', keywords: ['jambu'] },
      { nama: 'Melon', keywords: ['melon'] },
      { nama: 'Semangka', keywords: ['semangka'] },
      { nama: 'Strawberry', keywords: ['strawberry', 'arbei'] },
      { nama: 'Nanas', keywords: ['nanas'] },
      { nama: 'Nangka', keywords: ['nangka'] },
      { nama: 'Rambutan', keywords: ['rambutan'] },
      { nama: 'Sirsak', keywords: ['sirsak'] },
      { nama: 'Belimbing', keywords: ['belimbing'] },
      { nama: 'Sukun', keywords: ['sukun'] },
      { nama: 'Buah Naga', keywords: ['buah naga'] },
      { nama: 'Sawo', keywords: ['sawo'] },
      { nama: 'Tin', keywords: ['tin'] },
      { nama: 'Delima', keywords: ['delima'] },
      { nama: 'Anggur', keywords: ['anggur'] },
      { nama: 'Kersen', keywords: ['kersen'] },
    ]
  },
  {
    nama: 'Peternakan',
    subkategori: [
      { nama: 'Telur Ayam', keywords: ['telur ayam'] },
      { nama: 'Daging Ayam', keywords: ['daging ayam'] },
      { nama: 'Telur Bebek', keywords: ['telur bebek'] },
      { nama: 'Daging Bebek', keywords: ['daging bebek'] },
      { nama: 'Daging Domba', keywords: ['daging domba'] },
      { nama: 'Telur Entok', keywords: ['telur entok'] },
      { nama: 'Daging Entok', keywords: ['daging entok'] },
    ]
  },
  {
    nama: 'Perikanan',
    subkategori: [
      { nama: 'Ikan Lele', keywords: ['ikan lele', 'lele'] },
      { nama: 'Ikan Nila', keywords: ['ikan nila', 'nila'] },
      { nama: 'Ikan Mujair', keywords: ['ikan mujair', 'mujair'] },
      { nama: 'Ikan Mas', keywords: ['ikan mas'] },
      { nama: 'Ikan Patin', keywords: ['ikan patin', 'patin'] },
    ]
  },
  {
    nama: 'Olahan & Lainnya',
    subkategori: [
      { nama: 'Kompos', keywords: ['kompos'] },
      { nama: 'Magot', keywords: ['magot'] },
      { nama: 'Kasgot', keywords: ['kasgot'] },
      { nama: 'Ecoenzim', keywords: ['ecoenzim'] },
      { nama: 'POC', keywords: ['poc'] },
      { nama: 'Jamur Tiram', keywords: ['jamur tiram', 'jamur'] },
    ]
  },
];
