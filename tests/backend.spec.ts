import { choose } from './choices';
import { test, expect, type Page } from '@playwright/test';

async function confirmAction(page: Page, name: string) {
  await page.getByRole('alertdialog').getByRole('button', { name, exact: true }).click();
}
async function createTable(p: Page) {
  await p.goto('/');
  await p.getByLabel('Backend', { exact: true }).click();
  await p.getByText('Create backend', { exact: true }).click();
  await p.getByText('Create table', { exact: true }).click();
  await p.getByLabel('Table name').fill('trips');
  await p.getByLabel('Column 1', { exact: true }).fill('city');
  await p.getByText('Add column').click();
  await p.getByLabel('Column 2').fill('price');
  await choose(p.getByLabel('Type 2'), 'number');
  await p.getByRole('button', { name: 'Save', exact: true }).click();
  await p.getByText('New record').click();
  await p.getByLabel('city', { exact: true }).fill('Paris');
  await p.getByLabel('price', { exact: true }).fill('15.75');
  await p.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(p.locator('.dataGrid')).toContainText('Paris');
}

test('Flask workspace: private by default, grant public GET, pause and remove', async ({ page: p }) => {
  await createTable(p);
  await p.getByLabel('Edit record', { exact: true }).click();
  await p.getByLabel('city', { exact: true }).fill('Florence');
  await p.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(p.locator('.dataGrid')).toContainText('Florence');
  await p.getByText('API', { exact: true }).click();
  await p.getByText('Send', { exact: true }).click();
  await expect(p.locator('pre')).toContainText('403');
  await p.getByLabel(/GET ·/).click();
  await confirmAction(p, 'Allow GET');
  await expect(p.getByLabel(/GET ·/)).toBeChecked();
  await p.getByText('Send', { exact: true }).click();
  await expect(p.locator('pre')).toContainText('Florence');
  await p.getByText('Pause API').click();
  await expect(p.getByText('Resume API')).toBeVisible();
  await p.getByText('Send', { exact: true }).click();
  await expect(p.locator('pre')).toContainText('403');
  await p.reload();
  await p.getByLabel('Backend', { exact: true }).click();
  await expect(p.locator('.dataGrid')).toContainText('Florence');
  await p.getByLabel('Delete record', { exact: true }).click();
  const prompt = p.getByRole('alertdialog');
  await expect(prompt.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await p.keyboard.press('Escape');
  await expect(prompt).toHaveCount(0);
  await expect(p.locator('.dataGrid')).toContainText('Florence');
  await p.getByLabel('Delete record', { exact: true }).click();
  await confirmAction(p, 'Delete record');
  await expect(p.locator('.dataGrid')).not.toContainText('Florence');
  await p.getByLabel('Delete table', { exact: true }).click();
  await confirmAction(p, 'Delete table');
  await expect(p.getByText('Create table', { exact: true })).toBeVisible();
  await p.getByLabel('Connection', { exact: true }).click();
  await p.getByText('Delete backend').click();
  await confirmAction(p, 'Delete backend');
  await expect(p.getByText('Create backend', { exact: true })).toBeVisible();
});

test('bind heading, repeating list and form to the visitor API', async ({ page: p }) => {
  p.on('pageerror', (e) => {
    throw e;
  });
  await createTable(p);
  await p.getByText('API', { exact: true }).click();
  for (const method of ['GET', 'POST']) {
    const box = p.getByLabel(new RegExp(method + ' ·'));
    await box.click();
    await confirmAction(p, 'Allow ' + method);
    await expect(box).toBeChecked();
  }
  await p.getByText('Editor', { exact: true }).click();
  const data = p.getByText('Data', { exact: true });
  await data.click();
  await choose(p.getByLabel('Source column'), 'city');
  await p.getByLabel('Insert elements', { exact: true }).click();
  for (const mode of ['list', 'form']) {
    await p.getByText('Body', { exact: true }).click();
    await p.locator('.library').getByText('Container', { exact: true }).click();
    await data.click();
    await choose(p.getByLabel('Binding type'), mode);
    await p.getByText('Bind ' + mode, { exact: true }).click();
  }
  await expect(p.locator('.save')).toHaveText('Saved');
  await p.reload();
  const requests: string[] = [];
  p.on('request', (req) => {
    if (req.url().includes('/data/trips')) requests.push(req.headers().authorization ?? 'public');
  });
  await p.getByLabel('Live Preview', { exact: true }).click();
  const paper = p.locator('.paper');
  await expect(paper.locator('h1')).toHaveText('Paris');
  await expect(paper.locator('p').filter({ hasText: 'Paris' })).toHaveCount(1);
  await paper.getByLabel('city').fill('Berlin');
  await paper.getByLabel('price').fill('18.25');
  await paper.getByText('Submit', { exact: true }).click();
  await expect(paper.getByRole('status')).toHaveText('Submitted');
  await expect(paper.locator('h1')).toHaveText('Berlin');
  await expect(paper.locator('p').filter({ hasText: 'Berlin' })).toHaveCount(1);
  expect(requests.length).toBeGreaterThanOrEqual(5);
  expect(requests.every((v) => v === 'public')).toBeTruthy();
  await p.getByLabel('Exit Preview', { exact: true }).click();
  await p.getByLabel('Backend', { exact: true }).click();
  await expect(p.locator('.dataGrid')).toContainText('Berlin');
  await expect(p.locator('.dataGrid')).toContainText('18.25');
});

test('configure a filtered catalog and search, sort and page through it in preview', async ({ page: p }) => {
  p.on('pageerror', (err) => {
    throw err;
  });
  await createTable(p);
  for (const [city, price] of [
    ['Вологда', '15.75'],
    ['Рим', '20'],
  ]) {
    await p.getByText('New record').click();
    await p.getByLabel('city', { exact: true }).fill(city);
    await p.getByLabel('price', { exact: true }).fill(price);
    await p.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(p.locator('.dataGrid')).toContainText(city);
  }
  await p.getByText('API', { exact: true }).click();
  await p.getByLabel(/GET ·/).click();
  await confirmAction(p, 'Allow GET');
  await expect(p.getByLabel(/GET ·/)).toBeChecked();
  await p.getByText('Editor', { exact: true }).click();
  await p.getByLabel('Insert elements', { exact: true }).click();
  await p.getByText('Body', { exact: true }).click();
  await p.locator('.library').getByText('Container', { exact: true }).click();
  await p.getByText('Data', { exact: true }).click();
  await p.getByText('Bind list', { exact: true }).click();
  await choose(p.getByLabel('Sort column'), 'city');
  await choose(p.getByLabel('Sort order'), 'asc');
  await choose(p.getByLabel('Filter column'), 'price');
  await choose(p.getByLabel('Comparison'), 'gte');
  await p.getByLabel('At least', { exact: true }).fill('15.75');
  await p.getByRole('button', { name: 'Add condition' }).click();
  await choose(p.getByLabel('Filter column 2'), 'city');
  await choose(p.getByLabel('Comparison 2'), 'ne');
  await p.getByLabel('Filter value 2').fill('Рим');
  await p.getByRole('button', { name: 'Add condition' }).click();
  await p.getByLabel('Remove condition 3').click();
  for (const label of ['Search records', 'Change sort direction', 'Pagination'])
    await p.getByLabel(label).check();
  await p.getByLabel('Records per page').fill('1');
  await p.getByLabel('Records per page').press('Enter');
  await expect(p.locator('.save')).toHaveText('Saved');
  await p.reload();
  await p.getByLabel('Language', { exact: true }).click();
  await p.getByLabel('Предпросмотр', { exact: true }).click();
  const content = p.locator('.paper');
  const pages = content.locator('.pk-list-pages');
  await expect(pages).toContainText('Страница 1 / 2 · 2');
  await expect(content).toContainText('Paris');
  await pages.getByText('Далее').click();
  await expect(content).toContainText('Вологда');
  await expect(pages.getByText('Далее')).toBeDisabled();
  await choose(content.getByLabel('Сортировать по city'), 'desc');
  await expect(pages).toContainText('Страница 1 / 2 · 2');
  await expect(content).toContainText('Вологда');
  const search = content.getByLabel('Поиск по записям');
  await search.fill('вОЛОГ');
  await expect(pages).toContainText('Страница 1 / 1 · 1');
  await search.fill('Рим');
  await search.press('Enter');
  await expect(content).toContainText('Нет записей');
  await expect(pages).toBeHidden();
  await search.fill('');
  await expect(pages).toContainText('Страница 1 / 2 · 2');
  await expect(content).not.toContainText('Рим');
});
