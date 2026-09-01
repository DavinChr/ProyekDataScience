// Representasi struktur data entitas Sasaran (Sekolah / Lembaga Penerima Manfaat)
// Kolom tabel PostgreSQL 'sasaran':
// - id_sasaran     : SERIAL PRIMARY KEY
// - id_sppg        : INT REFERENCES sppg(id_sppg)
// - id_kelurahan   : INT REFERENCES kelurahan(id_kelurahan)
// - id_lokasi      : INT REFERENCES master_lokasi(id_lokasi)
// - nama           : VARCHAR(255) NOT NULL
// - alamat         : TEXT
// - latitude       : NUMERIC(10, 7)
// - longitude      : NUMERIC(10, 7)
// - jumlahporsi    : INT NOT NULL DEFAULT 0
// - isactive       : BOOLEAN DEFAULT TRUE
// - datecreated    : TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
// - datedeleted    : TIMESTAMPTZ (Soft delete marker)

module.exports = {
  tableName: 'sasaran',
  primaryKey: 'id_sasaran',
};
