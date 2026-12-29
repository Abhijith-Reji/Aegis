import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { closePool } from './db/index.js';
import { createApp } from './app.js';

const app = createApp();

const server = app.listen(env.PORT, '0.0.0.0', () => {
  logger.info('Aegis API server listening', {
    port: env.PORT,
    env: env.NODE_ENV,
    timezone: env.CLINIC_TIMEZONE,
  });
});

async function shutdown(signal: string): Promise<void> {
  logger.info(`Received ${signal}, shutting down gracefully...`);
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
