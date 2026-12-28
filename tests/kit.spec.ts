import { test, expect, type Page } from '@playwright/test';

async function nameItem(page: Page, name: string) {
  await page.locator('dialog input').fill(name);
  await page.keyboard.press('Enter');
}
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await page.goto('/');
  await page.getByLabel('Design library', { exact: true }).click();
});
test('publish, undo, reset and detach linked components', async ({ page }) => {
  await page.getByText('Create component', { exact: true }).click();
  await nameItem(page, 'Heading');
  await page.getByLabel('Insert component · Heading', { exact: true }).click();
  const heads = page.locator('.frame h1');
  await expect(heads).toHaveCount(2);
  const text = page.getByLabel('Text content', { exact: true });
  await text.fill('Into the woods.');
  await expect(heads.first()).toHaveText('Into the wild.');
  await page.getByText('Update all', { exact: true }).click();
  await expect(heads.first()).toHaveText('Into the woods.');
  await page.getByLabel('Undo (Ctrl+Z)', { exact: true }).click();
  await expect(heads.first()).toHaveText('Into the wild.');
  await expect(heads.last()).toHaveText('Into the woods.');
  await page.getByLabel('Restore from library', { exact: true }).click();
  await expect(heads.last()).toHaveText('Into the wild.');
  await page.getByLabel('Detach', { exact: true }).click();
  await text.fill('Independent');
  await expect(page.locator('.save')).toHaveText('Saved');
  await page.reload();
  await page.getByLabel('Design library', { exact: true }).click();
  await text.fill('Linked');
  await page.getByText('Update all', { exact: true }).click();
  await expect(heads).toHaveText(['Linked', 'Independent']);
  await page.getByLabel('Remove · Heading', { exact: true }).click();
  await expect(heads).toHaveText(['Linked', 'Independent']);
});
test('shared styles and project colors survive removal and undo', async ({ page }) => {
  await page.getByText('Styles', { exact: true }).click();
  await page.getByLabel('New color', { exact: true }).click();
  await nameItem(page, 'Forest');
  await page.getByLabel('Text color · Forest', { exact: true }).click();
  const heading = page.locator('.frame h1');
  await expect(heading).toHaveCSS('color', 'rgb(85, 74, 230)');
  await page.getByText('Save style', { exact: true }).click();
  await nameItem(page, 'Headline');
  const body = page.locator('.frame section p').first();
  await body.click();
  await page.getByLabel('Apply style · Headline', { exact: true }).click();
  await expect(body).toHaveCSS('font-size', '112px');
  await page.getByLabel('Edit color · Forest').click();
  await page.getByLabel('HEX').fill('#105541');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  for (const el of [heading, body]) await expect(el).toHaveCSS('color', 'rgb(16, 85, 65)');
  await page.getByLabel('Remove · Forest', { exact: true }).click();
  await expect(body).toHaveCSS('color', 'rgb(16, 85, 65)');
  await page.getByLabel('Undo (Ctrl+Z)', { exact: true }).click();
  await expect(page.getByLabel('Edit color · Forest')).toHaveAttribute('value', '#105541');
  await page.getByLabel('Code & export', { exact: true }).click();
  await page.getByLabel('site.css', { exact: true }).click();
  await expect(page.locator('dialog pre')).toContainText('var(--pk-');
});
test('insert a localized responsive section and edit its children', async ({ page }) => {
  await page.getByLabel('Language', { exact: true }).click();
  await page.getByText('Секции', { exact: true }).click();
  await page.getByPlaceholder('Найти в библиотеке').fill('Тариф');
  await expect(page.locator('.kitCard')).toHaveCount(1);
  await page.locator('.foot').getByText('Документ').click();
  await page.getByLabel('Вставить секцию · Тарифы', { exact: true }).click();
  const cards = page.locator('.frame section').last().locator('article');
  await expect(cards).toHaveCount(3);
  expect((await cards.first().boundingBox())!.y).toBeCloseTo((await cards.last().boundingBox())!.y);
  await page.getByLabel('Телефон', { exact: true }).click();
  await expect
    .poll(async () => (await cards.last().boundingBox())!.y - (await cards.first().boundingBox())!.y)
    .toBeGreaterThan(50);
  await cards.first().locator('h3').click();
  await page.getByLabel('Текст', { exact: true }).fill('2 100 ₽');
  await expect(cards.first()).toContainText('2 100 ₽');
});
