import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
const windows = process.platform === 'win32';
const venv = windows ? '.venv/Scripts/python.exe' : '.venv/bin/python';
export const python = existsSync(venv) ? venv : (windows ? 'python' : 'python3');
export function run(command, args) {
  const child = spawn(command, args, { stdio: 'inherit' });
  child.on('error', (err) => { console.error(err.message); process.exit(1); });
  process.once('exit', () => child.kill());
  child.on('exit', code => process.exit(code ?? 1));
  return child;
}
