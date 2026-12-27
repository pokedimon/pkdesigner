import { expect, test, type Page } from '@playwright/test';
import { unzipSync, strFromU8 } from 'fflate';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { starter } from '../src/utils/initialElements';

async function download(page: Page) {
  const wait = page.waitForEvent('download');
  await page.getByText('Download ZIP').click();
  const file = await wait;
  return unzipSync(readFileSync(await file.path()));
}

test('open the downloaded HTML, change viewport and follow a link', async ({ page }, info) => {
  await page.goto('/');
  await page.getByTitle('Code & export').click();
  await expect(page.locator('dialog pre')).toContainText('Into the wild.');
  await page.getByTitle('site.css', { exact: true }).click();
  await expect(page.locator('dialog pre')).toContainText('max-width: 768px');
  await page.getByLabel('Compact HTML & CSS').check();
  const zip = await download(page);
  expect(zip['media/inter-latin-wght-normal.woff2'].length).toBeGreaterThan(5000);
  expect(zip['media/lake.jpg'].length).toBeGreaterThan(100000);
  expect(zip['licenses/Inter.txt']).toBeTruthy();
  await page.getByText('React / TSX').click();
  await page.getByLabel('Export scope').selectOption('layer');
  await expect(page.locator('dialog pre')).toContainText('function Component()');
  await expect(page.locator('dialog pre')).not.toContainText('CURATED ADVENTURES');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toHaveCount(0);
  for (const [name, bytes] of Object.entries(zip)) {
    const path = info.outputPath(name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
  }
  await page.route('**/preview/**', (route) =>
    route.fulfill({
      path: info.outputPath(new URL(route.request().url()).pathname.slice('/preview/'.length)),
    }),
  );
  await page.goto('/preview/index.html');
  await expect(page.locator('h1')).toHaveCSS('font-size', '112px');
  await page.setViewportSize({ width: 390, height: 840 });
  await expect(page.locator('h1')).toHaveCSS('font-size', '58px');
  await page.getByText('Explore destinations').click();
  await expect(page).toHaveTitle('Destinations');
  await expect(page.locator('article img')).toHaveCount(3);
  expect(
    await page
      .locator('article img')
      .first()
      .evaluate((el: HTMLImageElement) => el.naturalWidth),
  ).toBeGreaterThan(0);
  await page.locator('footer a').click();
  await expect(page).toHaveTitle('Home');
});

test('download, build and run both site formats against the public Flask API', async ({
  page,
  request,
}, info) => {
  test.setTimeout(60000);
  const { id, key } = await (await request.post('/api/sites', { data: {} })).json();
  const api = '/api/sites/' + id;
  const headers = { Authorization: 'Bearer ' + key };
  const schema = await request.post(api + '/tables', {
    headers,
    data: { name: 'cities', fields: [{ name: 'name', type: 'text', required: true }] },
  });
  expect(schema.ok()).toBeTruthy();
  await request.patch(api + '/tables/cities', { headers, data: { readable: true, writable: true } });
  await request.post(api + '/data/cities', { data: { name: 'Kyoto' } });
  const p = starter(),
    nodes = p.pages[0].nodes;
  nodes[0].children![1].binding = { kind: 'record', table: 'cities', field: 'name' };
  nodes[1] = {
    ...nodes[1],
    binding: { kind: 'form', table: 'cities' },
    children: [
      {
        tag: 'input',
        id: 'name',
        name: 'name',
        styles: {},
        attributes: {},
        binding: { kind: 'input', field: 'name', type: 'text', required: true },
      },
      { tag: 'button', id: 'send', name: 'send', styles: {}, attributes: {}, textContent: 'Submit' },
    ],
  };
  p.pages[1].path = '/near/by';
  await page.goto('/');
  await page.getByTitle('All projects').click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'Test.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(p)),
  });
  await expect(page.locator('.paper h1')).toHaveText('Into the wild.');
  await expect(page.locator('.save')).toHaveText('Saved');
  await page.getByTitle('Backend', { exact: true }).click();
  await page.getByText('Connect existing backend').click();
  await page.getByLabel('Site ID').fill(id);
  await page.getByLabel('Management key').fill(key);
  await page.getByText('Connect', { exact: true }).click();
  await expect(page.locator('.dataGrid')).toContainText('Kyoto');
  await page.getByText('Editor', { exact: true }).click();
  await page.getByTitle('Code & export').click();
  const html = await download(page);
  await page.getByText('React / TSX').click();
  const react = await download(page);
  for (const archive of [html, react]) {
    for (const [name, bytes] of Object.entries(archive)) {
      expect(Buffer.from(bytes).includes(key)).toBeFalsy();
      if (archive === react) {
        const path = info.outputPath('app', name);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, bytes);
      }
    }
  }
  expect(strFromU8(react['src/Page1.tsx'])).toContain('LiveForm');
  execFileSync('npm', ['run', 'build'], { cwd: info.outputPath('app'), stdio: 'pipe' });
  const dataHeaders: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('/data/cities')) dataHeaders.push(req.headers().authorization ?? 'public');
  });
  await page.route('**/site/**', (route) => {
    const [format, file] = new URL(route.request().url()).pathname.slice(6).split(/\/(.*)/);
    if (format === 'react') return route.fulfill({ path: join(info.outputPath('app/dist'), file) });
    const type = file.endsWith('.html')
      ? 'text/html'
      : file.endsWith('.js')
        ? 'text/javascript'
        : file.endsWith('.css')
          ? 'text/css'
          : 'application/octet-stream';
    return route.fulfill({ body: Buffer.from(html[file]), contentType: type });
  });
  for (const [format, initial, next] of [
    ['html', 'Kyoto', 'Tokyo'],
    ['react', 'Tokyo', 'Osaka'],
  ]) {
    await page.goto('/site/' + format + '/index.html');
    await expect(page.locator('h1')).toHaveText(initial);
    await expect(page.locator('h1')).toHaveCSS('font-size', '112px');
    await page.getByLabel('name', { exact: true }).fill(next);
    await page.getByText('Submit', { exact: true }).click();
    await expect(page.locator('h1')).toHaveText(next);
    await page.getByText('Explore destinations').click();
    await expect(page).toHaveTitle('Destinations');
    await expect(page.locator('article')).toHaveCount(3);
  }
  expect(dataHeaders.length).toBeGreaterThanOrEqual(6);
  expect(dataHeaders.every((h) => h === 'public')).toBeTruthy();
});
