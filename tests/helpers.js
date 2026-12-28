import { test as base, expect } from '@playwright/test';

export const KEY = 'still.fasting.v1';
export const HOUR = 3600000;
// Every test starts on Wednesday 11 March 2026 at 10:00 in Jakarta. The clock keeps running from there.
export const NOW = new Date('2026-03-11T10:00:00+07:00').getTime();
export const at = text => new Date(text + ':00+07:00').getTime();

// All records in these tests are synthetic.
export const emptyState = {
  onboarded: false, plan: 12, plannedTime: '20:00', active: null, sessions: [], measurements: [], journal: [],
  program: null, programHistory: [], dayPlans: {}, water: {}, autoFrom: null, fastDays: null, checkinAsked: null, quests: { picked: [], ticks: {} },
};
// Someone on a 14-hour plan whose last meal is at 19:00, currently in their eating window.
export const eating = { ...emptyState, onboarded: true, plan: 14, plannedTime: '19:00', autoFrom: at('2026-03-11T09:00') };
// The same person, four hours into a fast.
export const fasting = { ...eating, active: { start: NOW - 4 * HOUR, goal: 14 }, autoFrom: NOW - 4 * HOUR };

export const test = base.extend({
  // Any uncaught error in the app fails the test, whatever else it checks.
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.clock.install({ time: NOW });
    await use(page);
    expect(errors, 'uncaught errors in the app').toEqual([]);
  },
});
export { expect };

/** Opens the app, with saved records already in place when `state` is given. Reloads keep what the app saved. */
export async function open(page, state) {
  if (state !== undefined) {
    const raw = typeof state === 'string' ? state : JSON.stringify(state);
    await page.addInitScript(([key, value]) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    }, [KEY, raw]);
  }
  await page.goto('/');
}

export const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);

export const goTo = (page, name) =>
  page.getByRole('navigation').getByRole('button', { name, exact: true }).click();

export const toast = page => page.locator('#toast');

/** The big countdown, in seconds. */
export async function countdown(page) {
  const [h, m, s] = (await page.locator('#timer').textContent()).split(':').map(Number);
  return h * 3600 + m * 60 + s;
}

/** Checks the countdown against an expected number of hours, allowing for the time the test itself takes. */
export async function expectCountdown(page, hours) {
  const left = await countdown(page);
  expect(left).toBeLessThanOrEqual(hours * 3600);
  expect(left).toBeGreaterThan(hours * 3600 - 60);
}

export const fastRows = page => page.locator('#sessionList .row');

/** Removes the only fast in History, whether its row has a Remove button or opens an editor that has one. */
export async function removeFast(page) {
  await fastRows(page).getByRole('button').click();
  const inEditor = page.getByRole('button', { name: 'Remove this fast' });
  await expect(inEditor.or(toast(page).getByText('Fast removed.'))).toBeVisible();
  if (await inEditor.isVisible()) await inEditor.click();
  await expect(toast(page)).toContainText('Fast removed.');
}
