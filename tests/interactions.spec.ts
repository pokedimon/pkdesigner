import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await page.goto('/');
  await page.getByTitle('Interactions', { exact: true }).click();
});

test('configure a click, save it and toggle a layer in preview with mouse and keyboard', async ({ page }) => {
  const title = page.locator('.frame h1');
  const description = page.locator('.frame section p').first();
  await page.getByLabel('Click action').selectOption('toggle');
  await page.getByLabel('Target layer').selectOption({ label: 'Hero section / Description' });
  await page.getByLabel('Hide target initially').check();
  await page.getByText('Rise', { exact: true }).click();
  await page.getByLabel('Animation trigger').selectOption('click');
  await expect(description).toBeVisible();
  await expect(page.locator('.save')).toHaveText('Saved');
  await page.reload();
  await page.getByTitle('Live Preview').click();
  await expect(description).toBeHidden();
  await expect(title).toHaveAttribute('aria-expanded', 'false');
  await title.click();
  await expect(description).toBeVisible();
  expect(await title.evaluate((el) => el.getAnimations().length)).toBe(1);
  await title.press('Enter');
  await expect(description).toBeHidden();
  await page.getByTitle('Exit Preview').click();
  await expect(description).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByTitle('Live Preview').click();
  await expect(description).toBeHidden();
  await title.press('Space');
  await expect(description).toBeVisible();
  expect(await title.evaluate((el) => el.getAnimations().length)).toBe(0);
});

test('time and preview an effect, then trigger it from another layer', async ({ page }) => {
  const title = page.locator('.frame h1');
  const description = page.locator('.frame section p').first();
  await page.getByText('Pulse', { exact: true }).click();
  await page.getByLabel('Animation trigger').selectOption('manual');
  const duration = page.getByLabel('Duration', { exact: true });
  await duration.fill('2400');
  await duration.press('Enter');
  await page.getByText('Play effect').click();
  expect(await title.evaluate((el) => el.getAnimations()[0]?.effect?.getTiming().duration)).toBe(2400);
  await description.click();
  await page.getByTitle('Interactions', { exact: true }).click();
  await page.getByLabel('Click action').selectOption('animate');
  await page.getByLabel('Target layer').selectOption({ label: 'Hero section / Hero heading' });
  await page.getByTitle('Live Preview').click();
  expect(await title.evaluate((el) => el.getAnimations().length)).toBe(0);
  await description.click();
  expect(await title.evaluate((el) => el.getAnimations()[0]?.effect?.getTiming().duration)).toBe(2400);
});

test('jump from an export warning to interactions, fix the action and check the Russian UI', async ({
  page,
}) => {
  await page.getByLabel('Click action').selectOption('scroll');
  await page.getByTitle('Code & export').click();
  await page.getByText('Check before export', { exact: false }).click();
  await page.getByText('Action target is missing or hidden', { exact: false }).click();
  await page.getByLabel('Target layer').selectOption({ label: 'Hero section / Description' });
  await page.getByTitle('Code & export').click();
  await expect(page.locator('dialog pre')).toContainText('data-pk-action="scroll"');
  await expect(page.getByText('Check before export', { exact: false })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByTitle('Language').click();
  await page.getByText('Плавно', { exact: true }).click();
  await page.getByLabel('Запуск анимации').selectOption('view');
  await page.getByLabel('Повторять при появлении').check();
  await page.getByTitle('Предпросмотр', { exact: true }).click();
  await expect(page.locator('.frame h1')).toHaveAttribute('data-pk-repeat', '');
  await expect(page.locator('.frame h1')).not.toHaveAttribute('data-pk-wait');
});

test('hover on a headline and scroll to the footer on click', async ({ page }) => {
  const title = page.locator('.frame h1');
  const footer = page.locator('.frame footer');
  await page.getByLabel('Click action').selectOption('scroll');
  await page.getByLabel('Target layer').selectOption({ label: 'Footer' });
  await page.getByText('Pulse', { exact: true }).click();
  await page.getByLabel('Animation trigger').selectOption('hover');
  const duration = page.getByLabel('Duration', { exact: true });
  await duration.fill('2400');
  await duration.press('Enter');
  await page.getByTitle('Live Preview').click();
  await expect(footer).not.toBeInViewport();
  await title.hover();
  expect(await title.evaluate((el) => el.getAnimations().length)).toBe(1);
  await title.click();
  await expect(footer).toBeInViewport({ ratio: 0.9 });
});
