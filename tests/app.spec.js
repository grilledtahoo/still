import { test, expect, open, saved, goTo, eating, fasting, expectCountdown } from './helpers.js';

const TABS = { Plan: 'plan', Progress: 'progress', Journal: 'journal', History: 'history', Today: 'today' };

test.describe('with normal motion', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  test('every tab opens its page and the navigation stays on screen', async ({ page }) => {
    await open(page, eating);
    for (const [name, id] of Object.entries(TABS)) {
      await goTo(page, name);
      await expect(page.locator('.page.active')).toHaveAttribute('id', id);
      await expect(page.locator('.page:visible')).toHaveCount(1);
      for (const tab of Object.keys(TABS)) {
        await expect(page.getByRole('navigation').getByRole('button', { name: tab, exact: true })).toBeInViewport({ ratio: 1 });
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, name + ' should not scroll sideways').toBeLessThanOrEqual(0);
    }
  });

  test('a dialog closes with Escape and by tapping outside', async ({ page }) => {
    await open(page, fasting);
    const dialog = page.getByRole('dialog', { name: 'Edit start time' });
    const edit = page.getByRole('button', { name: 'Edit start time' });
    await edit.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await edit.click();
    await expect(dialog).toBeVisible();
    // Taps right after opening are ignored on purpose, so a double tap does not close the dialog.
    await page.clock.fastForward(1000);
    await page.mouse.click(5, 5);
    await expect(dialog).toBeHidden();
  });
});

test('refresh reloads the app and keeps every record', async ({ page }) => {
  await open(page, fasting);
  const before = await saved(page);
  await page.evaluate(() => { window.beforeRefresh = true; });
  await page.getByRole('button', { name: 'Refresh app' }).click();
  await page.waitForFunction(() => !window.beforeRefresh && document.getElementById('timer')?.textContent.includes(':'));
  await expectCountdown(page, 10);
  expect(await saved(page)).toEqual(before);
  await expect(page).toHaveURL('/');
});
