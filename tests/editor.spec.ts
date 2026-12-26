import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await page.goto('/');
  await expect(page.locator('.paper h1')).toHaveText('Into the wild.');
});
test('insert, drag layers, resize and lock', async ({ page: p }) => {
  await p.getByTitle('Insert elements').click();
  await p
    .locator('.library')
    .getByText('Paragraph')
    .dragTo(p.locator('.paper section').first(), { targetPosition: { x: 12, y: 150 } });
  const paragraph = p.locator('.paper section').first().locator('p').last();
  await expect(paragraph).toContainText('Craft modern');
  await p.getByText('Layers', { exact: true }).first().click();
  await p
    .locator('.layer')
    .filter({ hasText: 'Paragraph' })
    .dragTo(p.locator('.layer').filter({ hasText: 'Destinations' }));
  await expect(p.locator('.paper section').last().locator('p').last()).toContainText('Craft modern');
  await p
    .locator('button.name')
    .getByText('Hero heading')
    .or(p.getByText('Hero heading', { exact: true }).first())
    .first()
    .click();
  const rect = (await p.locator('.handle.r').boundingBox())!;
  await p.mouse.move(rect.x + 4, rect.y + 4);
  await p.mouse.down();
  await p.mouse.move(rect.x + 60, rect.y + 4, { steps: 8 });
  await p.mouse.up();
  await expect(p.getByLabel('Width', { exact: true })).toHaveValue(/px$/);
  const hero = p.locator('.layer').filter({ hasText: 'Hero heading' });
  await hero.hover();
  await hero.getByTitle('Lock layer').click();
  await p.keyboard.press('Delete');
  await expect(p.locator('.paper h1')).toBeVisible();
});
test('concurrent edits are not silently overwritten', async ({ page: p, context }) => {
  await expect(p.locator('.save')).toHaveText('Saved');
  const other = await context.newPage();
  await other.goto('/');
  await expect(other.locator('.save')).toHaveText('Saved');
  await p.getByLabel('Text content').fill('First tab');
  await expect(p.locator('.save')).toHaveText('Saved');
  await other.getByLabel('Text content').fill('Other tab');
  await expect(other.locator('.top')).toContainText('Another tab');
  await p.reload();
  await expect(p.locator('.paper h1')).toHaveText('First tab');
});
test('copy and paste, group, ungroup and styled hover', async ({ page: p }) => {
  const heading = p.locator('.paper h1');
  await p.keyboard.press('Control+c');
  await p.keyboard.press('Control+v');
  await expect(heading).toHaveCount(2);
  await heading.first().click({ modifiers: ['Shift'] });
  await p.keyboard.press('Control+g');
  await expect(p.locator('.paper div[data-selected] h1')).toHaveCount(2);
  await p.keyboard.press('Control+Shift+g');
  await expect(p.locator('.paper h1[data-selected]')).toHaveCount(2);
  await heading.first().click();
  await p.getByLabel('State', { exact: true }).selectOption('Hover');
  await p.getByLabel('Color', { exact: true }).fill('#fe1212');
  await p.getByTitle('Live Preview').click();
  await heading.first().hover();
  await expect(heading.first()).toHaveCSS('color', 'rgb(254, 18, 18)');
  await heading.last().hover();
  await expect(heading.first()).toHaveCSS('color', 'rgb(255, 255, 255)');
});
test('move via keyboard, command palette, hidden layers and canvas input', async ({ page: p }) => {
  await p.keyboard.press('Control+k');
  await p.locator('dialog input').fill('Insert');
  await p.keyboard.press('Enter');
  await p.locator('.library').getByText('Text Input').click();
  const field = p.locator('.paper input');
  await expect(field).toBeVisible();
  await p.getByText('Layers', { exact: true }).first().click();
  const layer = p.locator('.layer').filter({ hasText: 'Input Field' });
  await layer.hover();
  await layer.getByTitle('Hide layer').click();
  await p.getByTitle('Live Preview').click();
  await expect(field).toHaveCount(0);
  await p.getByTitle('Exit Preview').click();
  await layer.getByTitle('Show layer').click();
  await p.getByTitle('Live Preview').click();
  await field.fill('Demo');
  await expect(field).toHaveValue('Demo');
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
