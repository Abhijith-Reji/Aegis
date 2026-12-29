import { ensureEnvFile, run } from './_shared.mjs';

ensureEnvFile();
console.log('Starting Aegis in Docker development mode (hot reload)...');
run('docker', ['compose', '-f', 'docker-compose.yml', '-f', 'docker-compose.dev.yml', 'up', '--build']);
