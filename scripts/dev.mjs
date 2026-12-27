import { python, run } from './python.mjs';
import { spawnSync } from 'node:child_process';

process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));
if (spawnSync(python, ['-c', 'import flask']).status === 0) {
  run(python, ['-m', 'backend', '--no-build']);
} else {
  console.warn('Flask unavailable. Starting the editor only. See README.md to enable site APIs.');
}
run(process.execPath, ['node_modules/vite/bin/vite.js', ...process.argv.slice(2)]);
