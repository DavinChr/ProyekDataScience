const crypto = require('crypto');

exports.sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
