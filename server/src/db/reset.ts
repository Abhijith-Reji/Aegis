import 'dotenv/config';
import { closePool, pool } from './index.js';
import { logger } from '../config/logger.js';

async function resetDatabase(): Promise<void> {
  if (process.env['NODE_ENV'] === 'production' && process.env['CONFIRM_RESET'] !== 'YES') {
    throw new Error('Refusing to reset database in production without CONFIRM_RESET=YES');
  }
  logger.warn('Resetting database schema public...');
  await pool.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await pool.query('DROP SCHEMA IF EXISTS drizzle CASCADE;');
  logger.info('Database reset complete. Run db:migrate and optionally db:seed.');
}

resetDatabase()
  .then(async () => {
    await closePool();
    process.exit(0);
  })
  .catch(async (err: unknown) => {
    logger.error('Database reset failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    await closePool();
    process.exit(1);
  });
