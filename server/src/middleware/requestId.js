// Middleware untuk menyematkan X-Request-ID unik (UUID) pada setiap request dan response
// Mempermudah penelusuran rantai log terdistribusi (distributed tracing) saat terjadi insiden/bug

const { randomUUID } = require('crypto');

function requestIdMiddleware(req, res, next) {
  // Gunakan ID yang sudah dikirim oleh client/proxy jika ada, atau buat UUID baru
  const reqId = req.headers['x-request-id'] || randomUUID();
  
  req.id = reqId;
  res.setHeader('X-Request-ID', reqId);
  
  next();
}

module.exports = requestIdMiddleware;
