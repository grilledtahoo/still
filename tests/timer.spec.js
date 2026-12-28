import { test, expect, open, saved, goTo, toast, eating, fasting, expectCountdown, at, NOW, HOUR } from './helpers.js';

test('the countdown stays right while the app is closed', async ({ page }) => {
  await open(page, fasting);
  await expectCountdown(page, 10);
  await page.clock.fastForward(3 * HOUR);
  await expectCountdown(page, 7);
  await page.reload();
  await expectCountdown(page, 7);
  expect((await saved(page)).active).toEqual(fasting.active);
});

test('the plan runs without taps: fast ends at its goal, the next starts at the last meal', async ({ page }) => {
  await open(page, fasting);
  // The fast that began at 06:00 reaches 14 hours at 20:00, after today's 19:00 meal.
  await page.clock.fastForward(10 * HOUR + 60000);
  await expect(page.locator('#timerHead')).toHaveText('Time to eat.');
  let state = await saved(page);
  expect(state.active).toBeNull();
  expect(state.sessions).toHaveLength(1);
  expect(state.sessions[0]).toMatchObject({ start: fasting.active.start, end: fasting.active.start + 14 * HOUR, auto: true });

  await page.clock.fastForward(23 * HOUR);
  await expect(page.locator('#timerHead')).toHaveText('Fasting in progress');
  state = await saved(page);
  expect(state.active).toEqual({ start: at('2026-03-12T19:00'), goal: 14 });
});

test('a removed automatic record does not come back', async ({ page }) => {
  const session = { id: 'auto-1', start: at('2026-03-10T19:00'), end: at('2026-03-11T09:00'), goal: 14, auto: true };
  await open(page, { ...eating, sessions: [session] });
  await goTo(page, 'History');
  await page.getByRole('button', { name: /^Remove fast from/ }).click();
  await expect(toast(page)).toContainText('Fast removed.');
  await page.reload();
  await expect(page.locator('#timerHead')).toHaveText('Time to eat.');
  await page.clock.fastForward(5000);
  expect((await saved(page)).sessions).toEqual([]);
});

test('the start time can be corrected, but not into the future or over another fast', async ({ page }) => {
  const earlier = { id: 'a', start: at('2026-03-10T10:00'), end: at('2026-03-10T20:00'), goal: 10 };
  await open(page, { ...fasting, sessions: [earlier] });
  const dialog = page.getByRole('dialog', { name: 'Edit start time' });
  const input = dialog.getByLabel('Last meal');
  await page.getByRole('button', { name: 'Edit start time' }).click();

  // The overlap is refused with a message; a future time is refused by the field itself.
  await input.fill('2026-03-10T19:00');
  await dialog.getByRole('button', { name: 'Save start time' }).click();
  await expect(toast(page)).toContainText('overlaps');
  await input.fill('2026-03-11T12:00');
  await dialog.getByRole('button', { name: 'Save start time' }).click();
  await expect(dialog).toBeVisible();
  expect((await saved(page)).active).toEqual(fasting.active);

  await input.fill('2026-03-11T04:30');
  await dialog.getByRole('button', { name: 'Save start time' }).click();
  await expect(dialog).toBeHidden();
  await expectCountdown(page, 8.5);
  const state = await saved(page);
  expect(state.active).toEqual({ start: at('2026-03-11T04:30'), goal: 14 });
  expect(state.sessions).toEqual([earlier]);
});

test('ending early keeps the reason, notes it in the journal and can be undone', async ({ page }) => {
  await open(page, fasting);
  const eat = page.getByRole('button', { name: 'Okay, I’m eating' });
  await eat.click();
  await page.getByRole('button', { name: 'Eating with people' }).click();
  await page.getByRole('button', { name: 'End fast' }).click();
  expect((await saved(page)).sessions[0]).toMatchObject({ start: fasting.active.start, reason: 'people' });
  await page.getByRole('button', { name: 'Undo, keep fasting' }).click();
  await expectCountdown(page, 10);
  expect(await saved(page)).toMatchObject({ active: fasting.active, sessions: [] });

  await eat.click();
  await page.getByRole('button', { name: 'Eating with people' }).click();
  await page.getByRole('button', { name: 'End fast' }).click();
  await page.getByRole('button', { name: 'Enjoy your meal' }).click();
  await goTo(page, 'Journal');
  await expect(page.locator('#journalStops')).toContainText('Ate with people.');
});

test('someone who feels unwell is never asked to keep fasting', async ({ page }) => {
  await open(page, fasting);
  await page.getByRole('button', { name: 'Okay, I’m eating' }).click();
  const keep = page.getByRole('button', { name: 'Keep fasting', exact: true });
  await expect(keep).toBeVisible();
  await page.getByRole('button', { name: 'Not feeling well' }).click();
  await expect(keep).toBeHidden();
});

test('a fast can be started by hand', async ({ page }) => {
  await open(page, eating);
  await page.getByRole('button', { name: 'Start fasting now' }).click();
  await expectCountdown(page, 14);
  const { active } = await saved(page);
  expect(active.goal).toBe(14);
  expect(active.start - NOW).toBeLessThan(60000);
});

test('a past fast can be logged once, and removing it can be undone', async ({ page }) => {
  await open(page, eating);
  await goTo(page, 'History');
  const form = page.locator('#pastForm');
  const log = async (start, end) => {
    await form.getByLabel('Start').fill(start);
    await form.getByLabel('End').fill(end);
    await form.getByRole('button', { name: 'Save fast' }).click();
  };
  await log('2026-03-09T19:00', '2026-03-10T08:00');
  await expect(toast(page)).toContainText('Fast saved.');
  await log('2026-03-09T20:00', '2026-03-10T09:00');
  await expect(toast(page)).toContainText('overlaps');
  const { sessions } = await saved(page);
  expect(sessions).toHaveLength(1);

  await page.getByRole('button', { name: /^Remove fast from/ }).click();
  expect((await saved(page)).sessions).toEqual([]);
  await toast(page).getByRole('button', { name: 'Undo' }).click();
  expect((await saved(page)).sessions).toEqual(sessions);
});
