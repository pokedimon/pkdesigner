import { choose } from './choices';
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await page.goto('/');
  await page.getByLabel('Interactions', { exact: true }).click();
});

test('configure a click, save it and toggle a layer in preview with mouse and keyboard', async ({ page }) => {
  const title = page.locator('.frame h1');
  const description = page.locator('.frame section p').first();
  await choose(page.getByLabel('Click action'), 'toggle');
  await choose(page.getByLabel('Target layer'), { label: 'Hero section / Description' });
  await page.getByLabel('Hide target initially').check();
  await page.getByText('Rise', { exact: true }).click();
  await choose(page.getByLabel('Animation trigger'), 'click');
  await expect(description).toBeVisible();
  await expect(page.locator('.save')).toHaveText('Saved');
  await page.reload();
  await page.getByLabel('Live Preview', { exact: true }).click();
  await expect(description).toBeHidden();
  await expect(title).toHaveAttribute('aria-expanded', 'false');
  await title.click();
  await expect(description).toBeVisible();
  expect(await title.evaluate((el) => el.getAnimations().length)).toBe(1);
  await title.press('Enter');
  await expect(description).toBeHidden();
  await page.getByLabel('Exit Preview', { exact: true }).click();
  await expect(description).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByLabel('Live Preview', { exact: true }).click();
  await expect(description).toBeHidden();
  await title.press('Space');
  await expect(description).toBeVisible();
  expect(await title.evaluate((el) => el.getAnimations().length)).toBe(0);
});

test('time and preview an effect, then trigger it from another layer', async ({ page }) => {
  const title = page.locator('.frame h1');
  const description = page.locator('.frame section p').first();
  await page.getByText('Pulse', { exact: true }).click();
  await choose(page.getByLabel('Animation trigger'), 'manual');
  const duration = page.getByLabel('Duration', { exact: true });
  await duration.fill('2400');
  await duration.press('Enter');
  await page.getByText('Play effect').click();
  expect(await title.evaluate((el) => el.getAnimations()[0]?.effect?.getTiming().duration)).toBe(2400);
  await description.click();
  await page.getByLabel('Interactions', { exact: true }).click();
  await choose(page.getByLabel('Click action'), 'animate');
  await choose(page.getByLabel('Target layer'), { label: 'Hero section / Hero heading' });
  await page.getByLabel('Live Preview', { exact: true }).click();
  expect(await title.evaluate((el) => el.getAnimations().length)).toBe(0);
  await description.click();
  expect(await title.evaluate((el) => el.getAnimations()[0]?.effect?.getTiming().duration)).toBe(2400);
});

test('jump from an export warning to interactions, fix the action and check the Russian UI', async ({
  page,
}) => {
  await choose(page.getByLabel('Click action'), 'scroll');
  await page.getByLabel('Code & export', { exact: true }).click();
  await page.getByText('Check before export', { exact: false }).click();
  await page.getByText('Action target is missing or hidden', { exact: false }).click();
  await choose(page.getByLabel('Target layer'), { label: 'Hero section / Description' });
  await page.getByLabel('Code & export', { exact: true }).click();
  await expect(page.locator('dialog pre')).toContainText('data-pk-action="scroll"');
  await expect(page.getByText('Check before export', { exact: false })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByLabel('Language', { exact: true }).click();
  await page.getByText('Плавно', { exact: true }).click();
  await choose(page.getByLabel('Запуск анимации'), 'view');
  await page.getByLabel('Повторять при появлении').check();
  await page.getByLabel('Предпросмотр', { exact: true }).click();
  await expect(page.locator('.frame h1')).toHaveAttribute('data-pk-repeat', '');
  await expect(page.locator('.frame h1')).not.toHaveAttribute('data-pk-wait');
});

test('hover on a headline and scroll to the footer on click', async ({ page }) => {
  const title = page.locator('.frame h1');
  const footer = page.locator('.frame footer');
  await choose(page.getByLabel('Click action'), 'scroll');
  await choose(page.getByLabel('Target layer'), { label: 'Footer' });
  await page.getByText('Pulse', { exact: true }).click();
  await choose(page.getByLabel('Animation trigger'), 'hover');
  const duration = page.getByLabel('Duration', { exact: true });
  await duration.fill('2400');
  await duration.press('Enter');
  await page.getByLabel('Live Preview', { exact: true }).click();
  await expect(footer).not.toBeInViewport();
  await title.hover();
  expect(await title.evaluate((el) => el.getAnimations().length)).toBe(1);
  await title.click();
  await expect(footer).toBeInViewport({ ratio: 0.9 });
});

test('reorder steps and restart a delayed action on a second click', async ({ page }) => {
  const action = page.getByLabel('Click action');
  const target = page.getByLabel('Target layer');
  await choose(action, 'show');
  await choose(target, { label: 'Hero section / Description' });
  await page.getByLabel('Hide target initially').check();
  await page.getByText('Add step', { exact: true }).click();
  await choose(action, 'hide');
  await choose(target, { label: 'Hero section / Description' });
  const wait = page.getByLabel('Wait before step');
  await wait.fill('2000');
  await wait.press('Enter');
  await page.getByLabel('Move step up', { exact: true }).click();
  await expect(page.locator('.stepList button').first()).toContainText('Hide');
  await page.getByLabel('Move step down', { exact: true }).click();
  await expect(page.locator('.stepList button').first()).toContainText('Show');
  await page.getByLabel('Remove step', { exact: true }).click();
  await expect(action).toHaveAttribute('value', 'show');
  await page.getByLabel('Undo (Ctrl+Z)', { exact: true }).click();
  await expect(page.locator('.stepList button')).toHaveCount(2);
  await expect(page.locator('.save')).toHaveText('Saved');
  await page.reload();
  await page.getByLabel('Live Preview', { exact: true }).click();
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
  await choose(trigger, 'hover');
  await page.getByText('Add animation', { exact: true }).click();
  await trigger.click();
  await expect(page.getByRole('option', { name: 'Hover', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.getByText('Zoom', { exact: true }).click();
  const duration = page.getByLabel('Duration', { exact: true });
  await duration.fill('2300');
  await duration.press('Enter');
  await page.getByLabel('Live Preview', { exact: true }).click();
  const title = page.locator('.frame h1');
  const timing = () => title.evaluate((el) => el.getAnimations()[0]?.effect?.getTiming().duration);
  await title.hover();
  expect(await timing()).toBe(550);
  await title.click();
  expect(await timing()).toBe(2300);
});
