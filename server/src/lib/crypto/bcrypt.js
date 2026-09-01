// Utility enkripsi kata sandi menggunakan pustaka bcrypt (hashing dan komparasi)

const bcrypt = require('bcrypt');

// Membandingkan teks sandi mentah dengan hash yang tersimpan di basis data
exports.compare = async (plain, hash) => bcrypt.compare(plain, hash);

// Melakukan hashing satu arah pada kata sandi mentah dengan salt rounds tertentu
exports.hash = async (plain, saltRounds = 10) => bcrypt.hash(plain, saltRounds);
