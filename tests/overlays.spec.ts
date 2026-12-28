import { test, expect } from '@playwright/test';
import { choose } from './choices';
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await page.goto('/');
  await expect(page.locator('.paper h1')).toBeVisible();
});
test('custom dropdowns support keyboard selection, search and Escape inside a dialog', async ({ page }) => {
  await expect(page.locator('select,datalist,input[type=color],input[type=date]')).toHaveCount(0);
  const state = page.getByLabel('State', { exact: true });
  await state.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(state).toHaveText('Hover');
  await state.press('Home');
  await page.keyboard.press('Enter');
  await page.getByLabel('Interactions', { exact: true }).click();
  await choose(page.getByLabel('Click action'), 'toggle');
  const target = page.getByLabel('Target layer');
  await target.click();
  const search = page.getByPlaceholder('Find an option…');
  await expect(search).toBeFocused();
  await search.fill('xyz_nothing');
  await expect(page.getByText('No matches', { exact: true })).toBeVisible();
  await search.fill('Hero section / Description');
  await expect(page.getByRole('option')).toHaveCount(1);
  await search.press('Enter');
  await expect(target).toContainText('Description');
  await expect(target).toBeFocused();
  await page.getByLabel('Code & export', { exact: true }).click();
  const scope = page.getByLabel('Export scope');
  await scope.click();
  await expect(page.getByRole('listbox')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(scope).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('calendar respects the parent dialog and keyboard navigation', async ({ page }) => {
  await page.getByLabel('Backend', { exact: true }).click();
  await page.getByText('Create backend', { exact: true }).click();
  await page.getByText('Create table', { exact: true }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Fill in the required field.');
  await expect(page.getByLabel('Table name')).toBeFocused();
  await page.getByLabel('Table name').fill('trips');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await choose(page.getByLabel('Type 1'), 'date');
  const date = page.getByLabel('default-0');
  await date.fill('2028-02-28');
  await date.press('Alt+ArrowDown');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: '2028-02-29' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(date).toHaveValue('2028-02-29');
  await date.click();
  await page.locator('.pk-calendar').getByLabel('Next month').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.pk-calendar')).toHaveCount(0);
  await expect(date).toHaveValue('2028-02-29');
  await expect(date).toBeFocused();
});
test('editable CSS suggestions accept typed values and keyboard selection', async ({ page }) => {
  const family = page.getByRole('combobox', { name: 'Font family', exact: true });
  await family.click();
  await family.fill('Geor');
  await expect(page.getByRole('option')).toHaveCount(1);
  await family.press('ArrowDown');
  await family.press('Enter');
  await expect(family).toHaveValue('Georgia');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await family.fill('Custom Family');
  await family.press('Tab');
  await expect(family).toHaveValue('Custom Family');
});
test('menus stay inside a small viewport in dark mode', async ({ page }) => {
  await page.getByLabel('Switch to Dark Theme').click();
  await page.getByLabel('Language', { exact: true }).click();
  await page.setViewportSize({ width: 320, height: 680 });
  await page.getByLabel('Код и экспорт').click();
  await page.getByRole('combobox').first().click();
  const menu = page.getByRole('listbox');
  await expect(menu).toBeVisible();
  await expect
    .poll(() =>
      menu.evaluate((el) => {
        const { x, y, right, bottom } = el.getBoundingClientRect();
        return x >= 0 && y >= 0 && right <= innerWidth && bottom <= innerHeight;
      }),
    )
    .toBeTruthy();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
});
