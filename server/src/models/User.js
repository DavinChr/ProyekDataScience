// Representasi struktur data entitas Pengguna (User Akun Sistem)
// Kolom tabel PostgreSQL 'users':
// - id_user        : SERIAL PRIMARY KEY
// - id_role        : INT REFERENCES roles(id_role)
// - username       : VARCHAR(100) UNIQUE NOT NULL
// - email          : VARCHAR(255)
// - password       : VARCHAR(255) NOT NULL (Bcrypt Hash)
// - isactive       : BOOLEAN DEFAULT TRUE
// - is_first_login : BOOLEAN DEFAULT TRUE
// - datecreated    : TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
// - datedeleted    : TIMESTAMPTZ (Soft delete marker)

module.exports = {
  tableName: 'users',
  primaryKey: 'id_user',
};
