const bcrypt = require('bcrypt');

exports.compare = async (plain, hash) => bcrypt.compare(plain, hash);
exports.hash = async (plain, saltRounds = 10) => bcrypt.hash(plain, saltRounds);
