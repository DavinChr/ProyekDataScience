const ImportServiceV2 = require('../services/import/ImportServiceV2');

exports.importExcelV2 = async (req, res, next) => {
  try {
    const payload = req.body;
    if (!payload) {
      return res.status(400).json({ error: 'Payload tidak boleh kosong' });
    }

    const adminId = req.user?.id || req.user?.sppgId || 1; // Sesuaikan dengan user dari token
    const result = await ImportServiceV2.processImport(payload, adminId);
    
    res.json(result);
  } catch (error) {
    next(error);
  }
};
