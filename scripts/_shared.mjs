import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const envPath = path.join(root, '.env');
const examplePath = path.join(root, '.env.example');

export function ensureEnvFile() {
  if (!fs.existsSync(envPath) && fs.existsSync(examplePath)) {
    fs.copyFileSync(examplePath, envPath);
    console.log('Created .env from .env.example. Review secrets before deploying.');
  }
}

export function run(cmd, args, opts = {}) {
  const result = spawnSync(cmd, args, {
    stdio: 'inherit',
    ...opts,
  });
  if (result.error) {
    console.error(`Failed to run "${cmd}": ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

/**
 * Runs a database script inside the running `server` container,
 * automatically supporting both production (`dist/db/*.js`) and
 * dev hot-reload (`src/db/*.ts` via tsx) container targets.
 */
export function runServerDbScript(scriptName, extraEnv = []) {
  const envFlags = extraEnv.flatMap((pair) => ['-e', pair]);
  const shellCmd = `if [ -f "dist/db/${scriptName}.js" ]; then exec node "dist/db/${scriptName}.js"; else exec npx tsx "src/db/${scriptName}.ts"; fi`;
  run('docker', ['compose', 'exec', ...envFlags, 'server', 'sh', '-c', shellCmd]);
}
