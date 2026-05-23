function parseInteger(value, fallbackValue, fieldName) {
  const parsedValue = Number.parseInt(value ?? fallbackValue, 10);

  if (Number.isNaN(parsedValue) || parsedValue <= 0) {
    throw new Error(`${fieldName} must be a positive integer.`);
  }

  return parsedValue;
}

function parseIdentifier(value, fallbackValue, fieldName) {
  const parsedValue = (value ?? fallbackValue).trim();

  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(parsedValue)) {
    throw new Error(
      `${fieldName} must use letters, numbers, and underscores only.`,
    );
  }

  return parsedValue;
}

function loadDatabaseConfig() {
  return {
    adminDatabase: parseIdentifier(
      process.env.PGADMIN_DATABASE,
      'postgres',
      'PGADMIN_DATABASE',
    ),
    database: parseIdentifier(process.env.PGDATABASE, 'aegis', 'PGDATABASE'),
    host: (process.env.PGHOST ?? 'localhost').trim(),
    password: process.env.PGPASSWORD ?? '',
    port: parseInteger(process.env.PGPORT, '5432', 'PGPORT'),
    user: (process.env.PGUSER ?? 'postgres').trim(),
  };
}

function toPgConnectionOptions(databaseConfig, databaseNameOverride) {
  return {
    database: databaseNameOverride ?? databaseConfig.database,
    host: databaseConfig.host,
    password: databaseConfig.password,
    port: databaseConfig.port,
    user: databaseConfig.user,
  };
}

module.exports = {
  loadDatabaseConfig,
  toPgConnectionOptions,
};
