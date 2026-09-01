// Utilitas pencatatan log terstruktur berbasis format JSON

const logger = {
  // Fungsi internal untuk memformat dan mencetak log sesuai level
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
        // Log debug hanya ditampilkan pada mode development
        if (process.env.NODE_ENV !== 'production') {
          console.debug(logString);
        }
        break;
      default:
        console.log(logString);
    }
  },

  info: (msg, meta) => logger.log('info', msg, meta),
  warn: (msg, meta) => logger.log('warn', msg, meta),
  error: (msg, meta) => logger.log('error', msg, meta),
  debug: (msg, meta) => logger.log('debug', msg, meta),
};

module.exports = logger;
