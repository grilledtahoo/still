import { test, expect, open, saved, goTo, toast, eating, at } from './helpers.js';

const program = { id: 'p1', preset: 'flexible', days: 14, started: at('2026-03-01T08:00'), time: '19:00', checkins: {}, status: 'active', completed: null };
const days = (from, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => ['2026-03-' + String(from + i).padStart(2, '0'), i % 3 ? 'comfortable' : 'rest']));
const state = (more = {}) => ({ ...eating, program, checkinAsked: '2026-03-10', quests: { picked: [], ticks: {} }, ...more });
const card = page => page.locator('#ringDialog');
const ring = page => page.locator('#ringDay');
const openRing = async page => { await ring(page).click(); await expect(card(page)).toBeVisible(); };
const reward = page => page.locator('#rewardDialog');
const row = (page, name) => card(page).locator('li', { hasText: name });
const next = async page => { await reward(page).getByRole('button', { name: /Next|Continue/ }).click(); await expect(reward(page)).toBeHidden(); };

test('pick two side quests, tick one, take it back, and swap without losing progress', async ({ page }) => {
  await open(page, state());
  await openRing(page);
  await card(page).getByRole('button', { name: 'Choose a side quest' }).click();
  const list = page.getByRole('dialog', { name: 'Side quests' });
  await list.getByRole('button', { name: 'Pick: Stretch for 5 minutes' }).click();
  await list.getByRole('button', { name: 'Pick: Cook a meal yourself' }).click();
  await expect(list.getByRole('button', { name: 'Pick: Yoga or mobility' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();

  await row(page, 'Stretch').getByRole('button', { name: 'Done today' }).click();
  await expect(row(page, 'Stretch')).toContainText('1 of 3');
  await row(page, 'Stretch').getByRole('button', { name: 'Undo' }).click();
  await expect(row(page, 'Stretch')).toContainText('0 of 3');
  await row(page, 'Stretch').getByRole('button', { name: 'Done today' }).click();

  await card(page).getByRole('button', { name: 'Change side quests' }).click();
  await list.getByRole('button', { name: 'Put aside: Stretch for 5 minutes' }).click();
  await expect(list.locator('li', { hasText: 'Stretch' })).toContainText('1 of 3');
  expect((await saved(page)).quests).toEqual({ picked: ['cook'], ticks: { stretch: { '2026-03-11': 1 } } });
});

test('the last tick of a level earns its star, once, and opens the next level', async ({ page }) => {
  await open(page, state({ quests: { picked: ['walk'], ticks: { walk: { '2026-03-08': 1, '2026-03-10': 1 } } } }));
  await openRing(page);
  await row(page, 'walk').getByRole('button', { name: 'Done today' }).click();
  await expect(reward(page)).toContainText('Cabbage White');
  await expect(reward(page)).toContainText('1 of 3 stars');
  await next(page);
  await expect(row(page, 'walk')).toContainText('7 times, once a day · 0 of 7');
  // The day that earned the star can no longer be taken back.
  await expect(row(page, 'walk').getByRole('button', { name: 'Undo' })).toHaveCount(0);
  await page.reload();
  await page.waitForTimeout(900);
  await expect(reward(page)).toBeHidden();
  await openRing(page);
  await card(page).getByRole('button', { name: 'See your collection' }).click();
  await page.getByRole('button', { name: 'Butterflies' }).click();
  await expect(page.locator('#flowerCount')).toHaveText('1 of 38');
  await page.getByRole('button', { name: /Cabbage White/ }).click();
  await expect(reward(page)).toContainText('Cabbage White');
});

test('steps climb from 10,000 to 20,000, also on the same day', async ({ page }) => {
  await open(page, state({ quests: { picked: ['steps'], ticks: {} } }));
  await openRing(page);
  const save = async n => { await page.getByLabel('Steps today').fill(String(n)); await row(page, 'Steps').getByRole('button', { name: 'Save' }).click(); };
  await save(6000);
  await expect(toast(page)).toContainText('4,000 to go today.');
  await save(10500);
  await expect(reward(page)).toContainText('1 of 3 stars');
  await next(page);
  await expect(row(page, 'Steps')).toContainText('Save it for a rest day.');
  await save(20100);
  await expect(reward(page)).toContainText('2 of 3 stars');
  await next(page);
  await save(500);
  await expect(toast(page)).toContainText('already earned a star');
  expect((await saved(page)).quests.ticks.steps).toEqual({ '2026-03-11': 20100 });
});

test('on OMAD the 20,000-step level waits for a rest day', async ({ page }) => {
  const omad = state({ plan: 22, program: { ...program, preset: 'omad' }, quests: { picked: ['steps'], ticks: { steps: { '2026-03-09': 12000 } } } });
  await open(page, omad);
  await openRing(page);
  await page.getByLabel('Steps today').fill('21000');
  await row(page, 'Steps').getByRole('button', { name: 'Save' }).click();
  await expect(toast(page)).toContainText('rest days only');
  await expect(row(page, 'Steps')).toContainText('0 of 1');
  await page.evaluate(() => update({ ...s, dayPlans: { '2026-03-11': { type: 'rest' } } }));
  await page.getByLabel('Steps today').fill('21000');
  await row(page, 'Steps').getByRole('button', { name: 'Save' }).click();
  await expect(reward(page)).toContainText('2 of 3 stars');
});

test('water quests read the water log, and taking water back takes the tick back', async ({ page }) => {
  await open(page, state({ quests: { picked: ['litre'], ticks: {} }, water: { '2026-03-11': 1250, '2026-03-10': 500 } }));
  await openRing(page);
  await page.locator('#waterPlus').evaluate(b => b.click());
  await expect(row(page, '1.5 litres')).toContainText('1 of 2');
  await page.locator('#waterMinus').evaluate(b => b.click());
  await expect(row(page, '1.5 litres')).toContainText('0 of 2');
});

test('a check-in grows the streak and finishes a chapter, whatever the answer', async ({ page }) => {
  await open(page, state({ checkinAsked: null, program: { ...program, checkins: days(4, 6) } }));
  await page.locator('#checkinDialog').getByRole('button', { name: 'Rest day' }).click();
  await expect(reward(page)).toContainText('7 days in a row');
  await expect(reward(page).locator('#rewardWeek .on')).toHaveCount(7);
  await next(page);
  await expect(reward(page)).toContainText(/Fern|Wren/);
  await next(page);
  await expect(reward(page)).toContainText('Wren');
  await next(page);
  await openRing(page);
  await expect(card(page).getByRole('button', { name: '7 days in a row' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  // Changing the answer celebrates nothing again.
  await goTo(page, 'Plan');
  await page.locator('#programPanel').getByRole('button', { name: 'As planned' }).click();
  await page.waitForTimeout(900);
  await expect(reward(page)).toBeHidden();
});

test('a missed day ends the streak but keeps every reward', async ({ page }) => {
  await open(page, state({ program: { ...program, checkins: days(1, 7) } }));
  await openRing(page);
  await expect(card(page)).not.toContainText('days in a row');
  expect(await page.evaluate(() => [streak().n, streak().best, collected()])).toEqual([0, 7, { robin: 1, wren: 1 }]);
});

test('main quest stars rise with finished plans, not with the plan chosen', async ({ page }) => {
  const done = i => ({ ...program, id: 'h' + i, preset: i % 2 ? 'gentle' : 'omad', started: at('2025-0' + (i + 1) + '-01T08:00'), checkins: Object.fromEntries(Array.from({ length: 14 }, (_, d) => ['2025-0' + (i + 1) + '-' + String(d + 1).padStart(2, '0'), 'rest'])), status: 'complete', completed: at('2025-0' + (i + 1) + '-20T08:00') });
  await open(page, state({ programHistory: [0, 1, 2].map(done), program: { ...program, checkins: days(8, 3) } }));
  expect(await page.evaluate(() => collected())).toEqual({ robin: 2, wren: 2, goldfinch: 2, kingfisher: 2, swallow: 2, hoopoe: 1, heron: 1, barnowl: 1 });
});

test('without a plan, quests rest and progress is kept', async ({ page }) => {
  await open(page, state({ program: null, quests: { picked: ['walk'], ticks: { walk: { '2026-03-10': 1 } } } }));
  await openRing(page);
  await expect(card(page)).toContainText('Quests run alongside a plan.');
  await expect(card(page).getByRole('button', { name: 'Done today' })).toHaveCount(0);
  await card(page).getByRole('button', { name: 'See plans' }).click();
  await expect(page.locator('#plan')).toHaveClass(/active/);
});

test('the timer ring shows the streak, today’s quests and a leaf per check-in', async ({ page }) => {
  await open(page, state({ checkinAsked: null, program: { ...program, checkins: days(9, 1) }, quests: { picked: ['stretch', 'steps'], ticks: { steps: { '2026-03-11': 4000 } } } }));
  await expect(page.locator('#checkinDialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#checkinDialog')).toBeHidden();
  await expect(ring(page)).toBeInViewport({ ratio: 1 });
  await expect(ring(page)).toContainText('1 day');
  await expect(ring(page)).toContainText('0/2');
  await expect(page.locator('#ringDays path')).toHaveCount(14);
  await expect(page.locator('#ringDays .on')).toHaveCount(1);
  // The skipped question can still be answered here.
  await expect(ring(page)).toHaveAccessibleName(/Check-in ready/);
  await openRing(page);
  await card(page).getByRole('button', { name: 'As planned' }).click();
  await expect(reward(page)).toContainText('2 days in a row');
  await next(page);
  await row(page, 'Stretch').getByRole('button', { name: 'Done today' }).click();
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  await expect(ring(page)).toHaveAccessibleName('Streak: 2 days. 1 of 2 side quests done today. Open streak and quests');
  await expect(page.locator('#ringDays .on')).toHaveCount(2);
});

test('during last night’s fast the ring keeps the streak and says when the check-in opens', async ({ page }) => {
  await open(page, state({ plan: 14, active: { start: at('2026-03-10T21:00'), goal: 14 }, autoFrom: at('2026-03-10T21:00'), program: { ...program, checkins: days(8, 2) } }));
  await expect(ring(page)).toContainText('2 days');
  await openRing(page);
  await expect(card(page)).toContainText('Planned for Today · 11:00.');
});

test('a new day clears yesterday’s ticks without a reload', async ({ page }) => {
  await open(page, state({ quests: { picked: ['walk'], ticks: { walk: { '2026-03-11': 1 } } } }));
  await expect(ring(page)).toContainText('1/1');
  await page.clock.setSystemTime(at('2026-03-12T00:01'));
  await page.clock.runFor(1500);
  await expect(ring(page)).toContainText('0/1');
});

test('messages show above the open sheet', async ({ page }) => {
  await open(page, state({ quests: { picked: ['steps'], ticks: {} } }));
  await openRing(page);
  await page.getByLabel('Steps today').fill('6000');
  await row(page, 'Steps').getByRole('button', { name: 'Save' }).click();
  await expect(toast(page)).toContainText('4,000 to go today.');
  expect(await toast(page).evaluate(t => t.matches(':popover-open'))).toBe(true);
});

test.describe('with normal motion', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });

  for (const kind of ['bird', 'butterfly', 'shell', 'feather', 'mushroom', 'flower', 'streak']) {
    test(kind + ' celebrations play to the end, can be skipped, and leave their words readable', async ({ page }) => {
      test.slow();
      await open(page, state());
      const all = await page.evaluate(kind => kind === 'flower' ? FLOWERS.map(f => ({ type: 'flower', id: f.id }))
        : kind === 'streak' ? [2, 100, 365].map(n => ({ type: 'streak', n }))
        : Object.keys(NAMES).filter(id => KINDS[id] === kind).map(id => ({ type: 'reward', id, star: 3 })), kind);
      expect(all.length).toBeGreaterThan(2);
      for (const item of all) {
        await page.evaluate(async item => { await playCelebration(item); for (let t = 0; t < 7; t += .37) showing.render(t); }, item);
        await page.locator('#rewardStage').click({ position: { x: 20, y: 20 } });
        await expect(reward(page), item.id).toHaveClass(/ready named/);
        await expect(reward(page).getByRole('heading')).toHaveCSS('opacity', '1');
        await expect(reward(page).getByRole('button', { name: 'Continue' })).toBeInViewport({ ratio: 1 });
        await page.keyboard.press('Escape');
        await expect(reward(page)).toBeHidden();
      }
    });
  }
});
