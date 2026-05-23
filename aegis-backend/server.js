const { loadEnvironmentFile } = require('./src/config/load-env');

loadEnvironmentFile();

const { createApp } = require('./src/app');

async function startServer() {
  const { app, config, cleanup } = await createApp();

  const server = app.listen(config.port, () => {
    console.log(
      `Aegis backend listening on http://localhost:${config.port} (database: ${config.database.database})`,
    );
  });

  let isShuttingDown = false;

  const shutdown = (signal) => {
    if (isShuttingDown) {
      return;
    }

    isShuttingDown = true;
    console.log(`${signal} received. Shutting down Aegis backend.`);

    server.close(async () => {
      try {
        await cleanup();
      } catch (error) {
        console.error('Error during backend cleanup.', error);
      } finally {
        process.exit(0);
      }
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((error) => {
  console.error('Aegis backend failed to start.', error);
  process.exit(1);
});
