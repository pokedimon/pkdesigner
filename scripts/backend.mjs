import { python, run } from './python.mjs';
run(python, ['-m', ...process.argv.slice(2)]);
