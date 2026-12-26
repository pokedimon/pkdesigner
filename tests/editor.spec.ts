import { test, expect } from '@playwright/test';
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await page.goto('/');
  await expect(page.locator('.paper h1')).toHaveText('Into the wild.');
});
test('edit, breakpoint, undo, autosave, reload, preview', async ({ page: p }) => {
  await p.getByLabel('Text content').fill('Across the Alps');
  await p.getByTitle('Mobile', { exact: true }).click();
  const size = p.getByLabel('Font size', { exact: true });
  await expect(size).toHaveValue('58px');
  await size.fill('39px');
  await p.getByTitle('Undo (Ctrl+Z)').click();
  await expect(size).toHaveValue('58px');
  await p.getByTitle('Redo (Ctrl+Y)').click();
  await expect(size).toHaveValue('39px');
  await p.getByTitle('Desktop', { exact: true }).click();
  await expect(size).toHaveValue('112px');
  await expect(p.locator('.save')).toHaveText('Saved');
  await p.reload();
  await expect(p.locator('.paper h1')).toHaveText('Across the Alps');
  await p.getByTitle('Mobile', { exact: true }).click();
  await expect(size).toHaveValue('39px');
  await p.getByTitle('Live Preview').click();
  await p.getByTitle('Exit Preview').click();
  await expect(p.locator('.paper h1')).toHaveText('Across the Alps');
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
test('direct editing, switching pages and empty project controls', async ({ page: p }) => {
  await p.locator('.paper h1').dblclick();
  await p.locator('.paper .direct').fill('Edited inline');
  await p.keyboard.press('Enter');
  await expect(p.locator('.paper h1')).toHaveText('Edited inline');
  await p.getByTitle('Compare screens').click();
  await expect(p.locator('.paper h1')).toHaveCount(3);
  await p.getByTitle('Compare screens').click();
  await p.getByTitle('Breakpoints').click();
  await p.locator('dialog input[aria-label=Width]').fill('650');
  await p.getByText('Apply').click();
  await expect(p.locator('.paper')).toHaveCSS('width', '650px');
  await p.getByTitle('Switch to Dark Theme').click();
  await p.getByTitle('Language').click();
  await p.reload();
  await expect(p.locator('html')).toHaveClass('dark');
  await expect(p.getByText('Просмотр', { exact: true })).toBeVisible();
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
