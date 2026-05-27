const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const bcrypt = require('bcrypt');

const { createAdminClient } = require('../connections/admin-client');
const { createAppPool } = require('../connections/app-pool');
const { loadConfig } = require('../../src/config');
const { loadEnvironmentFile } = require('../../src/config/load-env');

const sqlDirectory = path.resolve(__dirname, '../sql');

function loadRuntimeConfig() {
  loadEnvironmentFile();
  return loadConfig();
}

async function ensureDatabaseExists(databaseConfig) {
  const adminClient = createAdminClient(databaseConfig);

  try {
    await adminClient.connect();

    const existingDatabase = await adminClient.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [databaseConfig.database],
    );

    if (existingDatabase.rowCount === 0) {
      await adminClient.query(`CREATE DATABASE "${databaseConfig.database}"`);
    }
  } finally {
    await adminClient.end();
  }
}

async function dropAndCreateDatabase(databaseConfig) {
  const adminClient = createAdminClient(databaseConfig);

  try {
    await adminClient.connect();
    await adminClient.query(
      `
        SELECT pg_terminate_backend(pid)
        FROM pg_stat_activity
        WHERE datname = $1
          AND pid <> pg_backend_pid()
      `,
      [databaseConfig.database],
    );
    await adminClient.query(`DROP DATABASE IF EXISTS "${databaseConfig.database}"`);
    await adminClient.query(`CREATE DATABASE "${databaseConfig.database}"`);
  } finally {
    await adminClient.end();
  }
}

async function runMigrations(databaseConfig) {
  const appPool = createAppPool(databaseConfig);

  try {
    const sqlFiles = (await fs.readdir(sqlDirectory))
      .filter((fileName) => fileName.endsWith('.sql'))
      .sort();

    for (const fileName of sqlFiles) {
      const sql = await fs.readFile(path.join(sqlDirectory, fileName), 'utf8');
      await appPool.query(sql);
    }
  } finally {
    await appPool.end();
  }
}

async function seedDatabase(databaseConfig, seedUserConfig) {
  const appPool = createAppPool(databaseConfig);

  try {
    const now = new Date().toISOString();
    const passwordHash = await bcrypt.hash(seedUserConfig.password, 10);

    await appPool.query(
      `
        INSERT INTO users (
          user_id, name, email, password_hash, role, status, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, 'active', $6, $6)
        ON CONFLICT (email) DO UPDATE
        SET
          name = EXCLUDED.name,
          password_hash = EXCLUDED.password_hash,
          role = EXCLUDED.role,
          status = 'active',
          updated_at = EXCLUDED.updated_at
      `,
      [
        crypto.randomUUID(),
        seedUserConfig.name,
        seedUserConfig.email,
        passwordHash,
        seedUserConfig.role,
        now,
      ],
    );

    // Dummy doctor for Phase 1 testing
    const doctorId = crypto.randomUUID();
    await appPool.query(
      `
        INSERT INTO doctors (doctor_id, doctor_name, specialization, availability)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT DO NOTHING
      `,
      [
        doctorId,
        'Dr. John Doe',
        'Cardiology',
        'Mon-Fri 09:00-17:00'
      ]
    );

    // Dummy schedule for doctor
    await appPool.query(
      `
        INSERT INTO schedules (schedule_id, doctor_id, start_time, end_time, interval_minutes, token_limit)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT DO NOTHING
      `,
      [
        crypto.randomUUID(),
        doctorId,
        '09:00:00',
        '17:00:00',
        30,
        16
      ]
    );

  } finally {
    await appPool.end();
  }
}

async function runScript(scriptName, action) {
  const startedAt = Date.now();

  try {
    const config = loadRuntimeConfig();
    await action(config);
    const elapsedMs = Date.now() - startedAt;
    console.log(`${scriptName} completed in ${elapsedMs}ms.`);
  } catch (error) {
    console.error(`${scriptName} failed.`, error);
    process.exitCode = 1;
  }
}

module.exports = {
  dropAndCreateDatabase,
  ensureDatabaseExists,
  loadRuntimeConfig,
  runMigrations,
  runScript,
  seedDatabase,
};
