import { choose } from './choices';
import { test, expect, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { unzipSync, strFromU8 } from 'fflate';

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await page.goto('/');
  await expect(page.locator('.paper h1')).toHaveText('Into the wild.');
});

async function drag(page: Page, locator: Locator, x: number, y: number) {
  const box = (await locator.boundingBox())!;
  const left = box.x + box.width / 2,
    top = box.y + box.height / 2;
  await page.mouse.move(left, top);
  await page.mouse.down();
  await page.mouse.move(left + x, top + y, { steps: 6 });
  await page.mouse.up();
}

test('float, restore, collapse and dock the workspace', async ({ page }) => {
  const panel = page.locator('.panel.left');
  await drag(page, panel.locator('.panelGrip'), 180, 60);
  await expect(panel).toHaveCSS('position', 'fixed');
  const box = await panel.boundingBox();
  expect(box!.x).toBeGreaterThan(160);
  await page.reload();
  await expect(panel).toHaveCSS('position', 'fixed');
  expect((await panel.boundingBox())!.x).toBeCloseTo(box!.x);
  await page.getByLabel('Collapse workspace', { exact: true }).click();
  await expect(panel).toHaveCount(0);
  await page.getByLabel('Show layers', { exact: true }).click();
  await page.getByLabel('Dock panel', { exact: true }).click();
  await expect(panel).toHaveCSS('position', 'relative');
  await page.getByLabel('Collapse inspector', { exact: true }).click();
  await page.getByLabel('Show properties', { exact: true }).click();
  await expect(page.getByLabel('Text content')).toBeVisible();
});

test('edit Flex and Grid visually at separate breakpoints and keep CSS values in Russian', async ({
  page,
}) => {
  const section = page.locator('.paper > section').first();
  await page.locator('.layer').getByText('Hero section').click();
  await page.getByLabel('Reverse row', { exact: true }).click();
  await page.getByLabel('Top · Left', { exact: true }).click();
  await expect(section).toHaveCSS('flex-direction', 'row-reverse');
  await expect(section).toHaveCSS('justify-content', 'flex-end');
  await expect(section).toHaveCSS('align-items', 'start');
  await page.getByLabel('Mobile', { exact: true }).click();
  await page.getByLabel('Language', { exact: true }).click();
  await page.locator('.layoutControls').getByText('Сетка', { exact: true }).click();
  await expect(page.getByLabel('Тип', { exact: true })).toHaveAttribute('value', 'grid');
  await page.getByLabel('Добавить столбец', { exact: true }).click();
  await page.getByLabel('Добавить строку', { exact: true }).click();
  await expect(page.locator('.gridMap span')).toHaveCount(6);
  await expect(page.getByLabel('Столбцы', { exact: true })).toHaveValue('repeat(3, minmax(0, 1fr))');
  await expect(section).toHaveCSS('display', 'grid');
  await page.getByLabel('Компьютер', { exact: true }).click();
  await expect(section).toHaveCSS('display', 'flex');
  await choose(page.getByLabel('Состояние', { exact: true }), { label: 'Наведение' });
  await expect(page.getByLabel('Состояние', { exact: true })).toHaveAttribute('value', 'Hover');
});

test('drag spacing at fit zoom, preserve relative sides and undo each gesture', async ({ page }) => {
  const hero = page.locator('.paper > section').first();
  await page.locator('.layer').getByText('Hero section').click();
  await page.getByLabel('Edit spacing', { exact: true }).click();
  await expect(page.locator('.spaceHandle')).toHaveCount(8);
  await drag(page, page.getByRole('button', { name: 'Padding top', exact: true }), 0, 20);
  expect(await hero.evaluate((e) => parseFloat(getComputedStyle(e).paddingTop))).toBeGreaterThan(88);
  await expect(hero).toHaveCSS('padding-bottom', '68px');
  expect(await hero.evaluate((e) => (e as HTMLElement).style.paddingRight)).toBe('5%');
  await page.getByLabel('Undo (Ctrl+Z)', { exact: true }).click();
  await expect(hero).toHaveCSS('padding-top', '68px');
  await drag(page, page.locator('.gapHandle'), 0, 12);
  await expect(hero).toHaveCSS('gap', /^\d+px$/);
  await page.getByLabel('Edit spacing', { exact: true }).click();
  await page.keyboard.down('Alt');
  await drag(page, page.getByRole('button', { name: 'Margin left', exact: true }), -8, 0);
  await page.keyboard.up('Alt');
  await expect(page.locator('.spaceHandle')).toHaveCount(0);
  expect(await hero.evaluate((e) => parseFloat(getComputedStyle(e).marginLeft))).toBeGreaterThan(0);
});

test('show and clear snap guides during resize', async ({ page }) => {
  await page.getByLabel('Grid & rulers', { exact: true }).click();
  const box = (await page.locator('.handle.r').boundingBox())!;
  const section = (await page.locator('.paper > section').first().boundingBox())!;
  await page.mouse.move(box.x + 4, box.y + 4);
  await page.mouse.down();
  await page.mouse.move(section.x + section.width - 2, box.y + 4);
  await expect(page.locator('.snapLine.vertical')).toBeVisible();
  const heading = (await page.locator('.paper h1').boundingBox())!;
  expect(Math.abs(heading.x + heading.width - section.x - section.width)).toBeLessThan(1);
  await page.mouse.up();
  await expect(page.locator('.snapLine')).toHaveCount(0);
  await expect(page.getByLabel('Width', { exact: true })).toHaveValue(/\d+px/);
});

test('batch uploads, search, rename, reuse, remove and export images', async ({ page }) => {
  await page.getByLabel('Assets', { exact: true }).click();
  const images = page.locator('.assetImage');
  await expect(images).toHaveCount(4);
  await page.getByLabel('Upload images').setInputFiles(['public/images/trail.jpg', 'public/images/lake.jpg']);
  await expect(images).toHaveCount(6);
  await page.getByPlaceholder('Search images').fill('trail');
  await expect(images).toHaveCount(1);
  await page.getByLabel('Rename asset', { exact: true }).click();
  await page.locator('dialog input').fill('Trail photo');
  await page.keyboard.press('Enter');
  await page.getByLabel('Set as background', { exact: true }).click();
  expect(
    await page
      .locator('.paper h1')
      .evaluate((e) => getComputedStyle(e).backgroundImage.startsWith('url("data:image/')),
  ).toBe(true);
  await page.getByLabel('Insert image · Trail photo', { exact: true }).click();
  await page.getByLabel('Remove from library', { exact: true }).click();
  await expect(images).toHaveCount(0);
  await expect(page.locator('.save')).toHaveText('Saved');
  await page.reload();
  await expect(page.locator('.paper img[alt="Trail photo"]')).toHaveAttribute('src', /^data:image\/jpeg/);
  await page.getByLabel('Code & export', { exact: true }).click();
  const wait = page.waitForEvent('download');
  await page.getByText('Download ZIP').click();
  const zip = unzipSync(readFileSync(await (await wait).path()));
  const uploads = Object.keys(zip).filter((k) => k.startsWith('media/upload-'));
  expect(uploads).toHaveLength(1);
  expect(strFromU8(zip['site.css'])).toContain(uploads[0]);
  expect(strFromU8(zip['index.html'])).toContain(uploads[0]);
});

test('search folded layers and use contextual ordering, visibility and locks', async ({ page }) => {
  const entry = page.locator('.layer').filter({ hasText: 'Hero heading' });
  await page.getByLabel('Collapse all', { exact: true }).click();
  await expect(entry).toHaveCount(0);
  const search = page.getByPlaceholder('Search layers');
  await search.fill('wild');
  await expect(entry).toBeVisible();
  await search.clear();
  await page.getByLabel('Expand all', { exact: true }).click();
  const menu = page.locator('.popup');
  await entry.click({ button: 'right' });
  await menu.getByText('Move up', { exact: true }).click();
  await expect(page.locator('.paper section > h1:first-child')).toHaveCount(1);
  await entry.click({ button: 'right' });
  await menu.getByText('Lock layer').click();
  await entry.click({ button: 'right' });
  await expect(menu.getByText('Hide layer')).toBeDisabled();
  await menu.getByText('Unlock layer').click();
  await entry.click({ button: 'right' });
  await menu.getByText('Hide layer').click();
  await expect(page.locator('.paper h1')).toBeHidden();
  await entry.click({ button: 'right' });
  await menu.getByText('Show layer').click();
  await expect(page.locator('.paper h1')).toBeVisible();
});

test('all workspace tabs are reachable on small screens in Russian', async ({ page }) => {
  await page.getByLabel('Language', { exact: true }).click();
  for (const width of [1200, 800, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    if (width === 390) await page.getByLabel('Показать слои', { exact: true }).click();
    const tabs = page.locator('.panel.left .tabs');
    await expect(tabs).toBeVisible();
    expect(await tabs.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(tabs.getByLabel('Ресурсы', { exact: true }).locator('svg')).toBeVisible();
  }
  await page.getByLabel('Ресурсы', { exact: true }).click();
  await expect(page.getByPlaceholder('Найти изображение')).toBeVisible();
});

test('Russian database forms keep the original column types and localize validation', async ({ page }) => {
  await page.getByLabel('Language', { exact: true }).click();
  await page.getByLabel('Бэкенд', { exact: true }).click();
  await page.getByText('Создать бэкенд', { exact: true }).click();
  await page.getByText('Создать таблицу', { exact: true }).click();
  await page.getByLabel('Имя таблицы').fill('trips');
  await page.getByLabel('Колонка 1', { exact: true }).fill('city');
  await page.getByText('Добавить колонку').click();
  await page.getByLabel('Колонка 2').fill('city');
  const type = page.getByLabel('Тип 2');
  await choose(type, { label: 'Число' });
  await expect(type).toHaveAttribute('value', 'number');
  const save = page.getByRole('button', { name: 'Сохранить', exact: true });
  await save.click();
  await expect(page.locator('dialog')).toContainText('Колонка «city» уже есть');
  await page.getByLabel('Колонка 2').fill('price');
  await save.click();
  await expect(page.locator('.dataGrid')).toContainText('price');
});

test('drag an asset onto the leading edge of a reversed Flex row', async ({ page }) => {
  await page.locator('.layer').getByText('Hero section').click();
  await page.getByLabel('Reverse row', { exact: true }).click();
  await page.getByLabel('Assets', { exact: true }).click();
  const heading = page.locator('.paper h1');
  await page
    .getByLabel('Insert image · Yosemite', { exact: true })
    .dragTo(heading, { targetPosition: { x: 14, y: 10 } });
  const image = page.locator('.paper h1 + img');
  await expect(image).toHaveAttribute('src', '/images/alps.jpg');
  await expect(page.locator('[data-drop]')).toHaveCount(0);
  await page
    .locator('.assetGrid article')
    .filter({ hasText: 'Algarve' })
    .getByLabel('Replace image', { exact: true })
    .click();
  await expect(image).toHaveAttribute('src', '/images/coast.jpg');
  await page.getByLabel('Undo (Ctrl+Z)', { exact: true }).click();
  await expect(image).toHaveAttribute('src', '/images/alps.jpg');
});
