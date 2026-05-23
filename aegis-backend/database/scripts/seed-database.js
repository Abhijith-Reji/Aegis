const {
  ensureDatabaseExists,
  runMigrations,
  runScript,
  seedDatabase,
} = require('./helpers');

runScript('Database seed', async (config) => {
  await ensureDatabaseExists(config.database);
  await runMigrations(config.database);
  await seedDatabase(config.database, config.seedUser);
  console.log(
    `Seed user "${config.seedUser.email}" is ready in "${config.database.database}".`,
  );
});
