import { ensureEnvFile, runServerDbScript } from './_shared.mjs';

ensureEnvFile();
console.log('Running idempotent seed script inside server container...');
runServerDbScript('seed');
