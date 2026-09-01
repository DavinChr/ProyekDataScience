// Representasi struktur data entitas SPPG (Satuan Pelayanan Pangan Gizi)
// Kolom tabel PostgreSQL 'sppg':
// - id_sppg                  : SERIAL PRIMARY KEY
// - id_kelurahan             : INT REFERENCES kelurahan(id_kelurahan)
// - id_user                  : INT REFERENCES users(id_user)
// - nama                     : VARCHAR(255) NOT NULL
// - nama_kepala              : VARCHAR(255)
// - alamat                   : TEXT
// - latitude                 : NUMERIC(10, 7)
// - longitude                : NUMERIC(10, 7)
// - waktu_masak              : TIME
// - waktu_mulai_distribusi   : TIME
// - waktu_selesai_distribusi : TIME
// - isactive                 : BOOLEAN DEFAULT TRUE
// - datecreated              : TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
// - datedeleted              : TIMESTAMPTZ (Soft delete marker)

module.exports = {
  tableName: 'sppg',
  primaryKey: 'id_sppg',
};
