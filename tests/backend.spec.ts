import { test, expect, type Page } from '@playwright/test';

async function createTable(p: Page) {
  await p.goto('/');
  await p.getByTitle('Backend', { exact: true }).click();
  await p.getByText('Create backend', { exact: true }).click();
  await p.getByText('Create table', { exact: true }).click();
  await p.getByLabel('Table name').fill('trips');
  await p.getByLabel('Column 1', { exact: true }).fill('city');
  await p.getByText('Add column').click();
  await p.getByLabel('Column 2').fill('price');
  await p.getByLabel('Type 2').selectOption('number');
  await p.getByRole('button', { name: 'Save', exact: true }).click();
  await p.getByText('New record').click();
  await p.getByLabel('city', { exact: true }).fill('Paris');
  await p.getByLabel('price', { exact: true }).fill('15.75');
  await p.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(p.locator('.dataGrid')).toContainText('Paris');
}

test('Flask workspace: private by default, grant public GET, pause and remove', async ({ page: p }) => {
  p.on('dialog', (d) => d.accept());
  await createTable(p);
  await p.getByTitle('Edit record').click();
  await p.getByLabel('city', { exact: true }).fill('Florence');
  await p.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(p.locator('.dataGrid')).toContainText('Florence');
  await p.getByText('API', { exact: true }).click();
  await p.getByText('Send', { exact: true }).click();
  await expect(p.locator('pre')).toContainText('403');
  await p.getByLabel(/GET ·/).click();
  await expect(p.getByLabel(/GET ·/)).toBeChecked();
  await p.getByText('Send', { exact: true }).click();
  await expect(p.locator('pre')).toContainText('Florence');
  await p.getByText('Pause API').click();
  await expect(p.getByText('Resume API')).toBeVisible();
  await p.getByText('Send', { exact: true }).click();
  await expect(p.locator('pre')).toContainText('403');
  await p.reload();
  await p.getByTitle('Backend', { exact: true }).click();
  await expect(p.locator('.dataGrid')).toContainText('Florence');
  await p.getByTitle('Delete record').click();
  await expect(p.locator('.dataGrid')).not.toContainText('Florence');
  await p.getByTitle('Delete table').click();
  await expect(p.getByText('Create table', { exact: true })).toBeVisible();
  await p.getByTitle('Connection').click();
  await p.getByText('Delete backend').click();
  await expect(p.getByText('Create backend', { exact: true })).toBeVisible();
});
