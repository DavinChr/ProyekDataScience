// Handler endpoint impor data massal V2 berbasis payload JSON (Distribusi, Buruan SAE, Pasar, Koperasi)

const ImportServiceV2 = require('../services/import/ImportServiceV2');

// Menerima payload data dari hasil parsing frontend dan menyimpannya dalam satu transaksi atomic
exports.importExcelV2 = async (req, res, next) => {
  try {
    const payload = req.body;
    if (!payload) {
      return res.status(400).json({ error: 'Payload data impor tidak boleh kosong' });
    }

    const adminId = req.userId || 1;
    const result = await ImportServiceV2.processImport(payload, adminId);
    
    res.json(result);
  } catch (error) {
    console.error('[ImportControllerV2 Error]:', error);
    res.status(400).json({
      error: `Gagal memproses impor: ${error.message}`,
      detail: error.detail || null,
      code: error.code || null
    });
  }
};
