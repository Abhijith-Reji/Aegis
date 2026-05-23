const { ensureDatabaseExists, runScript } = require('./helpers');

runScript('Database creation', async (config) => {
  await ensureDatabaseExists(config.database);
  console.log(`Database "${config.database.database}" is ready.`);
});
