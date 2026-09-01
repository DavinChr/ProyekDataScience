/**
 * @file logger.js
 * @description Modul utilitas pencatatan log terstruktur (structured JSON logging).
 * Memformat output log ke standar JSON agar mudah diparsing oleh log aggregator (seperti Datadog, Loki, atau CloudWatch).
 * @module ConfigLogger
 */

/**
 * Objek logger terstruktur aplikasi.
 */
const logger = {
  /**
   * Fungsi internal untuk membentuk format JSON log dan mencetaknya ke konsol sesuai level log.
   *
   * @param {'info'|'warn'|'error'|'debug'} level - Tingkat keparahan log.
   * @param {string} msg - Pesan utama log.
   * @param {Record<string, any>} [meta={}] - Metadata kontekstual tambahan (request_id, user_id, ip, durasi, dll).
   * @returns {void}
   */
  log: (level, msg, meta = {}) => {
    const logEntry = {
      timestamp: new Date().toISOString(),
      level: level.toUpperCase(),
      message: msg,
      request_id: meta.request_id || null,
      user_id: meta.user_id || null,
      ip: meta.ip || null,
      endpoint: meta.endpoint || null,
      duration: meta.duration || null,
      ...meta
    };
    
    const logString = JSON.stringify(logEntry);

    switch (level) {
      case 'info':
        console.log(logString);
        break;
      case 'warn':
        console.warn(logString);
        break;
      case 'error':
        console.error(logString);
        break;
      case 'debug':
        // Log level debug hanya ditampilkan pada lingkungan non-produksi untuk menghemat I/O
        if (process.env.NODE_ENV !== 'production') {
          console.debug(logString);
        }
        break;
      default:
        console.log(logString);
    }
  },

  /** Mencatat log informasi umum */
  info: (msg, meta) => logger.log('info', msg, meta),

  /** Mencatat log peringatan potensi anomali */
  warn: (msg, meta) => logger.log('warn', msg, meta),

  /** Mencatat log kesalahan/exception */
  error: (msg, meta) => logger.log('error', msg, meta),

  /** Mencatat log diagnostik detail untuk debugging */
  debug: (msg, meta) => logger.log('debug', msg, meta),
};

module.exports = logger;
