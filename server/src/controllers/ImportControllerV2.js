const ImportServiceV2 = require('../services/import/ImportServiceV2');

exports.importExcelV2 = async (req, res, next) => {
  try {
    const payload = req.body;
    if (!payload) {
      return res.status(400).json({ error: 'Payload tidak boleh kosong' });
    }

    const adminId = req.userId || 1; // set by requireAdminOnly middleware
    const result = await ImportServiceV2.processImport(payload, adminId);
    
    res.json(result);
  } catch (error) {
    next(error);
  }
};
