import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { zipSync } from 'fflate';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const name = `pkdesigner-v${version}`;
const output = `release/${name}.zip`;
const files = { [name + '/VERSION']: Buffer.from(version + '\n') };

// Use an allowlist so local databases, credentials and development files stay out of releases.
for (const path of [
  'README.md',
  'CHANGELOG.md',
  'requirements.txt',
  'backend/__init__.py',
  'backend/__main__.py',
  'backend/database.py',
  'backend/schema.py',
  'backend/published.py',
  'dist/index.html',
  'dist/favicon.svg',
  'dist/THIRD-PARTY.md',
])
  files[name + '/' + path] = readFileSync(path);

for (const folder of ['dist/assets', 'dist/images']) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (!entry.isFile() || !/\.(?:js|css|woff2|jpg)$/.test(entry.name)) continue;
    const path = folder + '/' + entry.name;
    files[name + '/' + path] = readFileSync(path);
  }
}
for (const pkg of ['tailwindcss', '@fontsource-variable/inter', '@fontsource/dm-serif-display']) {
  files[`${name}/licenses/${pkg.split('/').at(-1)}.txt`] = readFileSync(`node_modules/${pkg}/LICENSE`);
}

mkdirSync('release', { recursive: true });
const zip = zipSync(files, { level: 6 });
writeFileSync(output, zip);
const digest = createHash('sha256').update(zip).digest('hex');
writeFileSync(output + '.sha256', `${digest}  ${name}.zip\n`);
console.log(`${output} · ${Object.keys(files).length} files · ${zip.length} bytes`);
