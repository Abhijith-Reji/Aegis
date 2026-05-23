const { Client } = require('pg');
const { toPgConnectionOptions } = require('../config');

function createAdminClient(databaseConfig) {
  return new Client(
    toPgConnectionOptions(databaseConfig, databaseConfig.adminDatabase),
  );
}

module.exports = {
  createAdminClient,
};
