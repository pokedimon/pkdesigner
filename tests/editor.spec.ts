import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await page.goto('/');
  await expect(page.locator('.paper h1')).toHaveText('Into the wild.');
});
test('editor shell, theme and preview', async ({ page: p }) => {
  await p.getByLabel('Text content').fill('Trail');
  await expect(p.locator('.paper h1')).toHaveText('Trail');
  await p.getByTitle('Switch to Dark Theme').click();
  await expect(p.locator('html')).toHaveClass('dark');
  await p.getByTitle('Live Preview').click();
  await expect(p.locator('.panel')).toHaveCount(0);
  await p.getByTitle('Exit Preview').click();
  await expect(p.locator('.panel')).toHaveCount(2);
});
