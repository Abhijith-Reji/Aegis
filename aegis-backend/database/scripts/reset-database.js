const {
  dropAndCreateDatabase,
  runMigrations,
  runScript,
  seedDatabase,
} = require('./helpers');

runScript('Database reset', async (config) => {
  await dropAndCreateDatabase(config.database);
  await runMigrations(config.database);
  await seedDatabase(config.database, config.seedUser);
  console.log(
    `Database "${config.database.database}" was recreated and seeded successfully.`,
  );
});
