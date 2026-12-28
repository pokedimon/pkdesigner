import { choose } from './choices';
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
  await p.getByLabel('Mobile', { exact: true }).click();
  const size = p.getByLabel('Font size', { exact: true });
  await expect(size).toHaveValue('58px');
  await size.fill('39px');
  await p.getByLabel('Undo (Ctrl+Z)', { exact: true }).click();
  await expect(size).toHaveValue('58px');
  await p.getByLabel('Redo (Ctrl+Y)', { exact: true }).click();
  await expect(size).toHaveValue('39px');
  await p.getByLabel('Desktop', { exact: true }).click();
  await expect(size).toHaveValue('112px');
  await expect(p.locator('.save')).toHaveText('Saved');
  await p.reload();
  await expect(p.locator('.paper h1')).toHaveText('Across the Alps');
  await p.getByLabel('Mobile', { exact: true }).click();
  await expect(size).toHaveValue('39px');
  await p.getByLabel('Live Preview', { exact: true }).click();
  await p.locator('.paper').getByText('Explore destinations', { exact: false }).click();
  await expect(p).toHaveURL(/#\/destinations$/);
  await expect(p.locator('.paper h1')).toHaveCount(0);
  await p.getByLabel('Exit Preview', { exact: true }).click();
  await expect(p.locator('.paper h1')).toHaveText('Across the Alps');
});
test('insert, drag layers, resize and lock', async ({ page: p }) => {
  await p.getByLabel('Insert elements', { exact: true }).click();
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
  await hero.getByLabel('Lock layer', { exact: true }).click();
  await p.keyboard.press('Delete');
  await expect(p.locator('.paper h1')).toBeVisible();
});
test('new project, pages, snapshots, JSON, trash', async ({ page: p }) => {
  await p.getByLabel('All projects', { exact: true }).click();
  await p.getByText('New project').click();
  await p.locator('dialog input').fill('Demo');
  await p.getByText('Confirm').click();
  await p.getByText('Pages', { exact: true }).click();
  await p.getByLabel('Add page', { exact: true }).click();
  await p.locator('dialog input').fill('About');
  await p.getByText('Confirm').click();
  await p.getByLabel('Insert elements', { exact: true }).click();
  await p.getByText('Heading 1', { exact: true }).click();
  await p.getByLabel('Version history', { exact: true }).click();
  await p.getByText('Create snapshot').click();
  await p.keyboard.press('Escape');
  await p.getByLabel('Text content').fill('Revised');
  await p.getByLabel('Version history', { exact: true }).click();
  await p.getByText('Restore').first().click();
  await expect(p.locator('.paper h1')).toHaveText('Design Without Limits');
  await p.getByLabel('All projects', { exact: true }).click();
  const card = p.locator('.projectCard').filter({ hasText: 'Demo' });
  const dl = p.waitForEvent('download');
  await card.getByLabel('Export JSON', { exact: true }).click();
  const path = await (await dl).path();
  await card.getByLabel('Delete', { exact: true }).click();
  await expect(card).toHaveCount(0);
  await p.locator('input[type=file]').setInputFiles(path);
  await p.getByText('Pages', { exact: true }).click();
  await p.locator('.pageItem').filter({ hasText: 'About' }).locator('button').first().click();
  await expect(p.locator('.paper h1')).toHaveText('Design Without Limits');
});
test('duplicate page has independent elements and shares site header', async ({ page: p }) => {
  await p.getByText('Pages', { exact: true }).click();
  await p.getByLabel('Duplicate page', { exact: true }).first().click();
  const heading = p.locator('.paper h1');
  await heading.click();
  await p.getByLabel('Text content').fill('Copy');
  await p.locator('.paper header a').first().click();
  await p.getByLabel('Text content').fill('Terra Europe');
  await p.locator('.pageItem').first().locator('button').first().click();
  await expect(heading).toHaveText('Into the wild.');
  await expect(p.locator('.paper header a').first()).toHaveText('Terra Europe');
  await p.getByLabel('Add page', { exact: true }).click();
  await p.locator('dialog input').fill('Новости');
  await p.keyboard.press('Enter');
  await p.getByText('Page', { exact: true }).click();
  const path = p.getByLabel('URL', { exact: false });
  await path.fill('/news/latest');
  await path.press('Tab');
  await p.getByLabel('Live Preview', { exact: true }).click();
  await expect(p).toHaveURL(/#\/news\/latest$/);
  await expect(p).toHaveTitle('Новости');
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
  await choose(p.getByLabel('State', { exact: true }), 'Hover');
  await p.getByLabel('Color', { exact: true }).fill('#fe1212');
  await p.getByLabel('Live Preview', { exact: true }).click();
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
  await p.getByLabel('Compare screens', { exact: true }).click();
  await expect(p.locator('.paper h1')).toHaveCount(3);
  await p.getByLabel('Compare screens', { exact: true }).click();
  await p.getByLabel('Breakpoints', { exact: true }).click();
  await p.locator('dialog input[aria-label=Width]').fill('650');
  await p.getByText('Apply').click();
  await expect(p.locator('.paper')).toHaveCSS('width', '650px');
  await p.getByLabel('Switch to Dark Theme', { exact: true }).click();
  await p.getByLabel('Language', { exact: true }).click();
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
  await layer.getByLabel('Hide layer', { exact: true }).click();
  await p.getByLabel('Live Preview', { exact: true }).click();
  await expect(field).toHaveCount(0);
  await p.getByLabel('Exit Preview', { exact: true }).click();
  await layer.getByLabel('Show layer', { exact: true }).click();
  await p.getByLabel('Live Preview', { exact: true }).click();
  await field.fill('Demo');
  await expect(field).toHaveValue('Demo');
});
test('new project round trip with empty editor, CSS and reset', async ({ page: p }) => {
  await p.getByLabel('All projects', { exact: true }).click();
  await p.getByText('New project').click();
  await p.locator('dialog input').fill('Blank');
  await p.keyboard.press('Enter');
  await p.locator('.empty button').click();
  await p.locator('.library').getByText('Container').click();
  await choose(p.getByLabel('Display', { exact: true }), 'grid');
  await p.locator('.library').getByText('Heading 1').click();
  await expect(p.locator('.paper > div')).toHaveCSS('display', 'grid');
  await p.getByLabel('Mobile', { exact: true }).click();
  await p.getByLabel('Font size', { exact: true }).fill('24px');
  await p.locator('.field').filter({ hasText: 'Font size' }).hover();
  await p.getByLabel('Reset Font size', { exact: true }).click();
  await expect(p.locator('.paper h1')).toHaveCSS('font-size', '36px');
  await p.reload();
  await expect(p.locator('.paper h1')).toHaveCSS('font-size', '36px');
});

test('editor and server report the same version and index is never cached', async ({ page }) => {
  const response = await page.request.get('/api/health');
  const { version } = await response.json();
  expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  await expect(page.locator('.foot .editorVersion')).toHaveText('v' + version);
  await page.getByLabel('Project settings', { exact: true }).click();
  await expect(page.locator('dialog')).toContainText('PKDesigner v' + version);
  expect((await page.request.get('/')).headers()['cache-control']).toContain('no-store');
});
