import { ensureEnvFile, runServerDbScript } from './_shared.mjs';

if (process.argv.includes('--yes') || process.env.CONFIRM_RESET === 'YES') {
  ensureEnvFile();
  console.log('Resetting PostgreSQL schema and re-applying migrations...');
  runServerDbScript('reset', ['CONFIRM_RESET=YES']);
  runServerDbScript('migrate');
  console.log('Database reset & migrated. Run `node scripts/db-seed.mjs` to load sample data.');
} else {
  console.error('Refusing to wipe database. Re-run with `--yes` to confirm.');
  process.exit(1);
}
