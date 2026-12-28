import { choose } from './choices';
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
  await page.getByLabel('Code & export', { exact: true }).click();
  await expect(page.locator('dialog pre')).toContainText('Into the wild.');
  await page.getByLabel('site.css', { exact: true }).click();
  await expect(page.locator('dialog pre')).toContainText('max-width: 768px');
  await page.getByLabel('Compact HTML & CSS').check();
  const zip = await download(page);
  expect(zip['media/inter-latin-wght-normal.woff2'].length).toBeGreaterThan(5000);
  expect(zip['media/lake.jpg'].length).toBeGreaterThan(100000);
  expect(zip['licenses/Inter.txt']).toBeTruthy();
  await page.getByText('React / TSX').click();
  await choose(page.getByLabel('Export scope'), 'layer');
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
    data: {
      name: 'cities',
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'arrival', type: 'date' },
        { name: 'region', type: 'text', default: 'Япония & More' },
      ],
    },
  });
  expect(schema.ok()).toBeTruthy();
  await request.patch(api + '/tables/cities', { headers, data: { readable: true, writable: true } });
  await request.post(api + '/data/cities', { data: { name: 'Oslo', region: 'Norway' } });
  await request.post(api + '/data/cities', { data: { name: 'Nara' } });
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
      {
        tag: 'input',
        name: 'arrival',
        id: 'arrival',
        attributes: {},
        styles: {},
        binding: { kind: 'input', field: 'arrival', type: 'date', required: true },
      },
      { tag: 'button', id: 'send', name: 'send', styles: {}, attributes: {}, textContent: 'Submit' },
    ],
  };
  nodes.push({
    tag: 'div',
    id: 'catalog',
    styles: {},
    attributes: {},
    name: 'Catalog',
    binding: {
      kind: 'list',
      table: 'cities',
      limit: 1,
      sort: 'id',
      order: 'desc',
      filter: { field: 'region', value: 'Япония & More', and: [{ field: 'id', op: 'gte', value: '2' }] },
      searchable: true,
      sortable: true,
      paginate: true,
    },
    children: [
      {
        tag: 'p',
        id: 'city_label',
        name: 'City',
        styles: {},
        attributes: {},
        binding: { kind: 'field', field: 'name' },
      },
    ],
  });
  const [badge, , description] = nodes[0].children!;
  badge.action = { kind: 'toggle', target: description.id };
  badge.motion = { effect: 'pulse', trigger: 'click', duration: 2000, easing: 'ease-out', delay: 0 };
  badge.action.steps = [{ kind: 'animate', target: description.id, wait: 50 }];
  description.motion = {
    effect: 'rise',
    trigger: 'hover',
    duration: 700,
    easing: 'ease',
    delay: 0,
    extra: [{ effect: 'pulse', trigger: 'manual', duration: 2200, easing: 'ease-in', delay: 0 }],
  };
  description.startHidden = true;
  p.pages[1].path = '/near/by';
  await page.goto('/');
  await page.getByLabel('All projects', { exact: true }).click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'Test.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(p)),
  });
  await expect(page.locator('.paper h1')).toHaveText('Into the wild.');
  await expect(page.locator('.save')).toHaveText('Saved');
  await page.getByLabel('Backend', { exact: true }).click();
  await page.getByText('Connect existing backend').click();
  await page.getByLabel('Site ID').fill(id);
  await page.getByLabel('Management key').fill(key);
  await page.getByText('Connect', { exact: true }).click();
  await expect(page.locator('.dataGrid')).toContainText('Kyoto');
  await page.getByText('Editor', { exact: true }).click();
  await page.getByLabel('Code & export', { exact: true }).click();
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
    const control = page.getByText('CURATED ADVENTURES', { exact: true });
    const details = page.locator('section p').first();
    await expect(details).toBeHidden();
    await control.click();
    await expect(details).toBeVisible();
    await expect(control).toHaveAttribute('aria-expanded', 'true');
    expect(await control.evaluate((el) => el.getAnimations().length)).toBeGreaterThan(0);
    await expect
      .poll(() => details.evaluate((el) => el.getAnimations()[0]?.effect?.getTiming().duration))
      .toBe(2200);
    await control.press('Enter');
    await expect(details).toBeHidden();
    const catalog = page.locator('.pk-catalog');
    const pager = page.locator('.pk-list-pages');
    await expect(catalog).toHaveText(initial);
    await pager.getByText('Next').click();
    await expect(catalog).toHaveText(format === 'html' ? 'Nara' : 'Kyoto');
    await choose(page.getByLabel('Sort by id'), 'asc');
    await expect(catalog).toHaveText('Nara');
    const search = page.getByLabel('Search records');
    await search.fill('Oslo');
    await expect(page.getByText('No records', { exact: true })).toBeVisible();
    await search.fill('kYo');
    await expect(catalog).toHaveText('Kyoto');
    await search.fill('');
    await choose(page.getByLabel('Sort by id'), 'desc');
    await expect(catalog).toHaveText(initial);
    const day = page.getByLabel('arrival', { exact: true });
    await day.click();
    await page.locator('.pk-calendar').getByRole('button', { name: 'Today' }).click();
    await expect(day).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
    await page.getByLabel('name', { exact: true }).fill(next);
    await page.getByText('Submit', { exact: true }).click();
    await expect(page.locator('h1')).toHaveText(next);
    await expect(catalog).toHaveText(next);
    await page.getByText('Explore destinations').click();
    await expect(page).toHaveTitle('Destinations');
    await expect(page.locator('article')).toHaveCount(3);
  }
  expect(dataHeaders.length).toBeGreaterThanOrEqual(6);
  expect(dataHeaders.every((h) => h === 'public')).toBeTruthy();
});

test('create, reopen, fix a broken link, export two responsive pages with an uploaded photo', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByLabel('All projects', { exact: true }).click();
  await page.getByText('New project').click();
  await page.locator('dialog input').fill('Atlas');
  await page.keyboard.press('Enter');
  const insert = page.getByLabel('Insert elements', { exact: true });
  const library = page.locator('.library');
  const code = page.getByLabel('Code & export', { exact: true });
  await insert.click();
  await library.getByText('Heading 1', { exact: true }).click();
  await page.getByLabel('Text content').fill('Discover');
  await page.getByLabel('Mobile', { exact: true }).click();
  await page.getByLabel('Font size', { exact: true }).fill('29px');
  await library.getByText('Text Link', { exact: true }).click();
  await page.getByText('Pages', { exact: true }).click();
  await page.getByLabel('Add page', { exact: true }).click();
  await page.locator('dialog input').fill('Gallery');
  await page.keyboard.press('Enter');
  await insert.click();
  await library.getByText('Image', { exact: true }).click();
  await page.getByLabel('Upload image').setInputFiles('public/images/coast.jpg');
  await expect(page.locator('.paper img')).toHaveAttribute('src', /^data:image\/jpeg/);
  await expect(page.locator('.save')).toHaveText('Saved');
  await page.reload();
  await expect(page.locator('.paper img')).toHaveAttribute('src', /^data:image\/jpeg/);
  await code.click();
  await page.getByText('Check before export', { exact: false }).click();
  await page.getByText('Choose a page or URL').click();
  await expect(page.locator('.paper h1')).toHaveText('Discover');
  await choose(page.getByLabel('Link to'), { label: 'Gallery' });
  await page.getByLabel('All projects', { exact: true }).click();
  await page.getByText('Atlas', { exact: true }).click();
  await code.click();
  await expect(page.locator('.exportChecks')).toHaveCount(0);
  const zip = await download(page);
  expect(strFromU8(zip['index.html'])).toContain('href="gallery/index.html"');
  expect(strFromU8(zip['site.css'])).toContain('font-size: 29px');
  expect(strFromU8(zip['gallery/index.html'])).toContain('../media/upload-0.jpeg');
  expect(
    Buffer.from(zip['media/upload-0.jpeg']).equals(readFileSync('public/images/coast.jpg')),
  ).toBeTruthy();
});

test('responsive editor panels and Russian toolbar do not overlap', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Language', { exact: true }).click();
  for (const width of [1302, 1190, 960, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    const top = page.locator('.top');
    expect(
      await top.evaluate((el) => {
        const [left, devices, right] = [...el.children].map((c) => c.getBoundingClientRect());
        return (
          left.right <= right.left &&
          el.scrollWidth <= el.clientWidth &&
          (left.bottom <= devices.top || (left.right <= devices.left && devices.right <= right.left))
        );
      }),
    ).toBeTruthy();
  }
  await expect(page.locator('.panel')).toHaveCount(0);
  await page.getByLabel('Код и экспорт', { exact: true }).click();
  await expect(page.getByText('Скачать ZIP')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1250, height: 800 });
  await expect(page.locator('.panel')).toHaveCount(2);
});
