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

test('reorder steps and restart a delayed action on a second click', async ({ page }) => {
  const action = page.getByLabel('Click action');
  const target = page.getByLabel('Target layer');
  await action.selectOption('show');
  await target.selectOption({ label: 'Hero section / Description' });
  await page.getByLabel('Hide target initially').check();
  await page.getByText('Add step', { exact: true }).click();
  await action.selectOption('hide');
  await target.selectOption({ label: 'Hero section / Description' });
  const wait = page.getByLabel('Wait before step');
  await wait.fill('2000');
  await wait.press('Enter');
  await page.getByTitle('Move step up').click();
  await expect(page.locator('.stepList button').first()).toContainText('Hide');
  await page.getByTitle('Move step down').click();
  await expect(page.locator('.stepList button').first()).toContainText('Show');
  await page.getByTitle('Remove step').click();
  await expect(action).toHaveValue('show');
  await page.getByTitle('Undo (Ctrl+Z)').click();
  await expect(page.locator('.stepList button')).toHaveCount(2);
  await expect(page.locator('.save')).toHaveText('Saved');
  await page.reload();
  await page.getByTitle('Live Preview').click();
  const heading = page.locator('.frame h1'),
    text = page.locator('.frame section p').first();
  await expect(text).toBeHidden();
  const now = new Date('2026-01-01T10:00:00Z');
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 10000));
  await heading.dispatchEvent('click');
  await expect(text).toBeVisible();
  await page.clock.fastForward(1500);
  await heading.dispatchEvent('click');
  await page.clock.fastForward(1000);
  await expect(text).toBeVisible();
  await page.clock.fastForward(1100);
  await expect(text).toBeHidden();
});

test('one layer has distinct hover and click animations', async ({ page }) => {
  await page.getByText('Pulse', { exact: true }).click();
  const trigger = page.getByLabel('Animation trigger');
  await trigger.selectOption('hover');
  await page.getByText('Add animation', { exact: true }).click();
  await expect(trigger.locator('[value=hover]')).toBeDisabled();
  await page.getByText('Zoom', { exact: true }).click();
  const duration = page.getByLabel('Duration', { exact: true });
  await duration.fill('2300');
  await duration.press('Enter');
  await page.getByTitle('Live Preview').click();
  const title = page.locator('.frame h1');
  const timing = () => title.evaluate((el) => el.getAnimations()[0]?.effect?.getTiming().duration);
  await title.hover();
  expect(await timing()).toBe(550);
  await title.click();
  expect(await timing()).toBe(2300);
});
