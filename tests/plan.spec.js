import { test, expect, open, saved, goTo, eating, expectCountdown } from './helpers.js';

test('first open: the chooser suggests a plan and starts it', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Select plan', exact: true }).click();
  await page.getByRole('button', { name: 'Find my plan' }).click();
  await page.getByRole('button', { name: 'None of these' }).click();
  await page.getByRole('button', { name: '12 to 14 hours' }).click();
  await page.getByRole('button', { name: 'Every day' }).click();
  await page.getByRole('button', { name: 'No, later' }).click();
  await expect(page.getByRole('dialog', { name: 'Balanced' })).toBeVisible();
  await page.getByRole('button', { name: 'Use this plan' }).click();

  // 14 hours from a 19:00 dinner ended at 09:00, so it is time to eat until 19:00.
  await expect(page.locator('#timerHead')).toHaveText('Time to eat.');
  await expectCountdown(page, 9);
  expect(await saved(page)).toMatchObject({ onboarded: true, plan: 14, plannedTime: '19:00', program: { preset: 'flexible' } });
});

test('the safety question comes first, stops the chooser and is never saved', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Select plan', exact: true }).click();
  await page.getByRole('button', { name: 'Find my plan' }).click();
  await expect(page.getByRole('heading', { name: 'Does any of this apply to you?' })).toBeVisible();
  await page.getByRole('button', { name: 'Yes, or I am not sure' }).click();
  await expect(page.getByRole('heading', { name: 'Please check with a clinician first.' })).toBeVisible();
  await page.getByRole('button', { name: 'Open my journal' }).click();
  await expect(page.locator('#journalText')).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
});

test('no preset goes past 16 hours except OMAD, which needs a confirmation', async ({ page }) => {
  await open(page, eating);
  await goTo(page, 'Plan');
  const ratios = await page.locator('[data-plan] .preset-ratio').allTextContents();
  expect(ratios.length).toBeGreaterThan(0);
  expect(ratios.filter(r => parseInt(r, 10) > 16)).toEqual(['22:2']);

  await page.locator('[data-preset="omad"]').click();
  const use = page.getByRole('button', { name: 'Use this plan' });
  await expect(use).toBeDisabled();
  await page.getByRole('checkbox', { name: /I already fast 16 hours/ }).check();
  await expect(use).toBeEnabled();
});

test('a day can be set to rest and back', async ({ page }) => {
  await open(page, eating);
  await goTo(page, 'Plan');
  const today = page.locator('[data-day="2026-03-11"]');
  await today.click();
  await page.getByLabel('Rhythm').selectOption('rest');
  await page.getByRole('button', { name: 'Save day' }).click();
  await expect(today).toContainText('Rest');
  await today.click();
  await page.getByRole('button', { name: 'Use regular plan' }).click();
  await expect(today).toContainText('14h');
});
