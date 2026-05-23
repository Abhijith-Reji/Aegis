const { loadDatabaseConfig } = require('../../database/config');
const { ValidationError } = require('../utils/errors');
const { normalizeEmail } = require('../utils/validation');

const DEFAULT_JWT_SECRET = 'aegis-local-development-secret';
const ALLOWED_ROLES = new Set(['admin', 'staff', 'patient']);

function parsePort(rawPort) {
  const parsedPort = Number.parseInt(rawPort ?? '3000', 10);

  if (Number.isNaN(parsedPort) || parsedPort <= 0) {
    throw new ValidationError('PORT must be a valid positive integer.');
  }

  return parsedPort;
}

function parseOrigins(rawOrigins) {
  return (rawOrigins ?? 'http://localhost:4200')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function loadConfig() {
  const role = (process.env.AUTH_SEED_ROLE ?? 'admin').trim().toLowerCase();

  if (!ALLOWED_ROLES.has(role)) {
    throw new ValidationError(
      'AUTH_SEED_ROLE must be one of: admin, staff, patient.',
    );
  }

  if (
    process.env.NODE_ENV === 'production' &&
    (process.env.JWT_SECRET ?? DEFAULT_JWT_SECRET) === DEFAULT_JWT_SECRET
  ) {
    throw new ValidationError(
      'JWT_SECRET must be set to a non-default value in production.',
    );
  }

  return {
    database: loadDatabaseConfig(),
    frontendOrigins: parseOrigins(process.env.FRONTEND_ORIGIN),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '12h',
    jwtSecret: process.env.JWT_SECRET?.trim() || DEFAULT_JWT_SECRET,
    port: parsePort(process.env.PORT),
    seedUser: {
      email: normalizeEmail(process.env.AUTH_SEED_EMAIL ?? 'admin@aegis.local'),
      name: process.env.AUTH_SEED_NAME?.trim() || 'Aegis Administrator',
      password: process.env.AUTH_SEED_PASSWORD?.trim() || 'Aegis@123',
      role,
    },
  };
}

module.exports = {
  loadConfig,
};
