import { readFile } from 'node:fs/promises';
import { test, expect, open, saved, goTo, toast, fastRows, emptyState, eating, fasting, at, KEY } from './helpers.js';

// Every saved field, none at its default, so a field that backup or restore forgets shows up as a difference.
const full = {
  onboarded: true, plan: 14, plannedTime: '19:00',
  active: { start: at('2026-03-11T06:00'), goal: 14 },
  sessions: [
    { id: 's1', start: at('2026-03-09T19:00'), end: at('2026-03-10T09:00'), goal: 14, auto: true },
    { id: 's2', start: at('2026-03-10T19:00'), end: at('2026-03-11T01:00'), goal: 14, reason: 'hungry' },
  ],
  measurements: [{ id: 'm1', date: '2026-03-10', created: at('2026-03-10T08:00'), updated: at('2026-03-10T08:05'), weight: 70, height: 170, fat: 20, waist: 80, chest: 95, rfmSex: 'male' }],
  journal: [{ id: 'j1', date: '2026-03-10', created: at('2026-03-10T21:00'), updated: at('2026-03-10T21:05'), text: 'Synthetic note.', rating: 5 }],
  program: { id: 'p2', preset: 'part', days: 14, started: at('2026-03-09T08:00'), time: '19:00', checkins: { '2026-03-10': 'adjusted' }, status: 'active', completed: null },
  programHistory: [{ id: 'p1', preset: 'gentle', days: 14, started: at('2026-02-01T08:00'), time: '20:00', checkins: { '2026-02-01': 'comfortable' }, status: 'ended', completed: null }],
  dayPlans: { '2026-03-12': { type: 'rest' }, '2026-03-13': { type: 'fast', hours: 13, time: '18:30' } },
  water: { '2026-03-10': 750 },
  autoFrom: at('2026-03-11T01:00'),
  fastDays: [1, 3, 5],
  checkinAsked: '2026-03-09',
  quests: { picked: ['walk', 'steps'], ticks: { walk: { '2026-03-09': 1 }, steps: { '2026-03-10': 12000 } } },
};
const backup = (state, name = 'backup.json') => ({
  name, mimeType: 'application/json', buffer: Buffer.from(typeof state === 'string' ? state : JSON.stringify({ version: 1, ...state })),
});
const restore = (page, file) => page.locator('#importFile').setInputFiles(file);

test('a backup restores every record on a fresh installation', async ({ page, browser, contextOptions, baseURL }) => {
  await open(page, full);
  await goTo(page, 'History');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const file = await readFile(await (await downloading).path(), 'utf8');

  const context = await browser.newContext({ ...contextOptions, baseURL, timezoneId: 'Asia/Jakarta', serviceWorkers: 'block' });
  const fresh = await context.newPage();
  await fresh.clock.install({ time: at('2026-03-11T10:05') });
  await open(fresh);
  await restore(fresh, backup(file));
  await expect(toast(fresh)).toContainText('Full journal restored.');
  expect(await saved(fresh)).toMatchObject(full);
  await context.close();
});

test('the backup test covers every field the app saves', async ({ page }) => {
  await open(page, eating);
  await page.getByRole('button', { name: 'Start fasting now' }).click();
  const fields = Object.keys(await saved(page));
  expect(fields.filter(k => !(k in full)), 'new saved fields: add them to `full` above so backup and restore stay tested').toEqual([]);
  for (const k of Object.keys(emptyState)) expect(full[k], k + ' should not be at its default').not.toEqual(emptyState[k]);
});

test('restoring into an existing journal merges and keeps the running fast', async ({ page }) => {
  const mine = { id: 'mine', date: '2026-03-10', created: at('2026-03-10T22:00'), updated: at('2026-03-10T22:00'), text: 'My own page.', rating: null };
  await open(page, { ...fasting, journal: [mine] });
  await restore(page, backup({ ...full, active: { start: at('2026-03-11T02:00'), goal: 16 } }));
  await expect(toast(page)).toContainText('Journal records merged.');
  const state = await saved(page);
  expect(state.active).toEqual(fasting.active);
  expect(state.journal).toEqual([mine]);
  expect(state.sessions.map(x => x.id).sort()).toEqual(['s1', 's2']);
  expect(state.measurements).toHaveLength(1);
});

test('an invalid backup changes nothing', async ({ page }) => {
  await open(page, fasting);
  const before = await saved(page);
  const broken = { ...full, sessions: [{ id: 's1', start: 5, end: 1, goal: 14 }] };
  for (const file of [backup('not json'), backup(broken)]) {
    await restore(page, file);
    await expect(toast(page)).toContainText('Invalid backup.');
    await expect(page.locator('#importFile')).toHaveValue('');
    expect(await saved(page)).toEqual(before);
  }
});

test('records that cannot be read are copied aside, never lost', async ({ page }) => {
  const raw = '{"sessions": [broken';
  await open(page, raw);
  await expect(page.getByRole('alert')).toContainText('Some records could not be read.');
  const copies = await page.evaluate(() =>
    Object.keys(localStorage).filter(k => k.startsWith('still.fasting.damaged.')).map(k => localStorage.getItem(k)));
  expect(copies).toEqual([raw]);
});

test('a journal saved by an older version still opens', async ({ page }) => {
  const session = { id: 'old', start: at('2026-03-10T19:00'), end: at('2026-03-11T07:00'), goal: 12 };
  await open(page, { plan: 12, sessions: [session] });
  await expect(page.locator('#timerHead')).toHaveText('Time to eat.');
  await goTo(page, 'History');
  await expect(fastRows(page)).toHaveCount(1);
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).sessions, KEY)).toEqual([session]);
});
