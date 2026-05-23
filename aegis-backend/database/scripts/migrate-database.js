const {
  ensureDatabaseExists,
  runMigrations,
  runScript,
} = require('./helpers');

runScript('Database migration', async (config) => {
  await ensureDatabaseExists(config.database);
  await runMigrations(config.database);
  console.log(`Migrations applied to "${config.database.database}".`);
});
