const { Pool } = require('pg');
const { toPgConnectionOptions } = require('../config');

function createAppPool(databaseConfig) {
  return new Pool(toPgConnectionOptions(databaseConfig));
}

module.exports = {
  createAppPool,
};
