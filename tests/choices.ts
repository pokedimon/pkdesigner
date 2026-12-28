import type { Locator } from '@playwright/test';

export async function choose(trigger: Locator, option: string | { label: string }) {
  await trigger.click();
  const list = trigger.page().getByRole('listbox');
  const row =
    typeof option === 'string'
      ? list.locator('[data-value=' + JSON.stringify(option) + ']')
      : list.getByRole('option', { name: option.label, exact: true });
  await row.click();
}
