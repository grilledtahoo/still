import { test, expect, open, saved, goTo, toast, eating, fasting, at } from './helpers.js';

const program = { id: 'p1', preset: 'flexible', days: 14, started: at('2026-03-08T08:00'), time: '19:00', checkins: {}, status: 'active', completed: null };
const lastNight = { id: 's1', start: at('2026-03-10T19:00'), end: at('2026-03-11T09:00'), goal: 14, auto: true };
const onPlan = { ...eating, sessions: [lastNight], program };
const ask = page => page.locator('#checkinDialog');
// The question appears half a second after opening, so wait past that before saying it stayed away.
const expectNoQuestion = async page => { await page.waitForTimeout(900); await expect(ask(page)).toBeHidden(); };

test('the first open of the day asks about yesterday and saves with one tap', async ({ page }) => {
  await open(page, onPlan);
  await expect(page.getByRole('dialog', { name: 'How did yesterday’s fast go?' })).toBeVisible();
  await expect(ask(page)).toContainText('19:00 to 09:00 · 14h 0m');
  await ask(page).getByRole('button', { name: 'As planned' }).click();
  await expect(ask(page)).toBeHidden();
  await expect(toast(page)).toContainText('Check-in saved.');
  expect((await saved(page)).program.checkins).toEqual({ '2026-03-10': 'comfortable' });
  await page.reload();
  await expectNoQuestion(page);
});

test('skipping keeps the question away until tomorrow, and Plan can still answer it', async ({ page }) => {
  await open(page, onPlan);
  await expect(ask(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(ask(page)).toBeHidden();
  await page.reload();
  await expectNoQuestion(page);

  await goTo(page, 'Plan');
  const panel = page.locator('#programPanel');
  await expect(panel).toContainText('Check-in for Tuesday');
  await panel.getByRole('button', { name: 'Adjusted schedule' }).click();
  expect((await saved(page)).program.checkins).toEqual({ '2026-03-10': 'adjusted' });
  // The first check-in also earns a flower, which opens a second later and covers the page.
  const flower = page.locator('#rewardDialog');
  await expect(flower).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(flower).toBeHidden();
  await panel.getByRole('button', { name: 'As planned' }).click();
  expect((await saved(page)).program.checkins).toEqual({ '2026-03-10': 'comfortable' });

  await page.clock.setSystemTime(at('2026-03-12T10:00'));
  await page.reload();
  await expect(ask(page)).toBeVisible();
});

test('the question waits while last night’s fast is running', async ({ page }) => {
  await open(page, { ...fasting, program, active: { start: at('2026-03-10T21:00'), goal: 14 }, autoFrom: at('2026-03-10T21:00') });
  await expectNoQuestion(page);
  await goTo(page, 'Plan');
  await expect(page.locator('#programPanel')).toContainText('Opens when your current fast ends.');
  await page.clock.setSystemTime(at('2026-03-11T11:30'));
  await page.reload();
  await expect(ask(page)).toContainText('21:00 to 11:00');
});

test('a last meal after midnight still counts for the evening before', async ({ page }) => {
  await open(page, { ...onPlan, sessions: [{ ...lastNight, start: at('2026-03-11T00:30') }] });
  await ask(page).getByRole('button', { name: 'Adjusted schedule' }).click();
  expect((await saved(page)).program.checkins).toEqual({ '2026-03-10': 'adjusted' });
});

test('a planned rest day gets its own question', async ({ page }) => {
  await open(page, { ...eating, fastDays: [1, 3, 5], program: { ...program, preset: 'part' } });
  await expect(ask(page)).toContainText('Yesterday was a rest day.');
  await ask(page).getByRole('button', { name: 'Rest day' }).click();
  expect((await saved(page)).program.checkins).toEqual({ '2026-03-10': 'rest' });
});

test('no question on the first day of a plan, or on a custom schedule', async ({ page }) => {
  await open(page, { ...onPlan, program: { ...program, started: at('2026-03-11T08:00') } });
  await expectNoQuestion(page);
  await goTo(page, 'Plan');
  await expect(page.locator('#programPanel')).toContainText('Your first check-in opens tomorrow.');
  await page.getByRole('button', { name: 'End plan' }).click();
  await page.locator('#confirmEndProgram').click();
  await goTo(page, 'Today');
  await expectNoQuestion(page);
});

test('the last check-in completes the plan', async ({ page }) => {
  await open(page, { ...onPlan, program: { ...program, days: 1 } });
  await ask(page).getByRole('button', { name: 'As planned' }).click();
  await expect(toast(page)).toContainText('Milestone reached!');
  expect((await saved(page)).program.status).toBe('complete');
});
