// Handler endpoint seeding data awal (roles dan dummy akun) untuk keperluan testing development

const { handle } = require('../middleware/errorHandler');
const AuthService = require('../services/AuthService');

// Menginisialisasi role master dan akun pengujian awal jika belum tersedia di basis data
const seed = handle(async (req, res) => {
  const result = await AuthService.seedDevelopmentData();
  res.json(result);
});

module.exports = { seed };
