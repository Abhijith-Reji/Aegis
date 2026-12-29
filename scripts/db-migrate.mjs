import { ensureEnvFile, runServerDbScript } from './_shared.mjs';

ensureEnvFile();
console.log('Running tracked Drizzle migrations inside server container...');
runServerDbScript('migrate');
