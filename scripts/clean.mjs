import { run } from './_shared.mjs';

const wipeVolumes = process.argv.includes('--volumes');
const args = ['compose', 'down', '--remove-orphans'];
if (wipeVolumes) args.push('-v');
console.log(`Stopping Aegis containers${wipeVolumes ? ' and deleting volumes' : ''}...`);
run('docker', args);
