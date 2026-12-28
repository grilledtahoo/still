import { test, expect, open, saved, goTo, eating } from './helpers.js';

test('one measurement per day: saving again corrects the same record', async ({ page }) => {
  await open(page, eating);
  await goTo(page, 'Progress');
  await page.getByLabel('Weight (kg)').fill('70');
  await page.getByLabel('Height (cm)').fill('170');
  await page.getByRole('button', { name: 'Save daily measurement' }).click();
  await expect(page.locator('#lastWeight')).toContainText('70.0');
  const [first] = (await saved(page)).measurements;

  await page.getByRole('button', { name: 'Edit saved measurement' }).click();
  await page.getByLabel('Weight (kg)').fill('69.5');
  await page.getByRole('button', { name: 'Save correction' }).click();
  await expect(page.locator('#lastWeight')).toContainText('69.5');
  const { measurements } = await saved(page);
  expect(measurements).toHaveLength(1);
  expect(measurements[0]).toMatchObject({ id: first.id, date: '2026-03-11', weight: 69.5, height: 170, fat: null });
});

test('an unsaved measurement survives a reload', async ({ page }) => {
  await open(page, eating);
  await goTo(page, 'Progress');
  await page.getByLabel('Weight (kg)').fill('71');
  await page.reload();
  await goTo(page, 'Progress');
  await expect(page.getByLabel('Weight (kg)')).toHaveValue('71');
  expect((await saved(page)).measurements).toEqual([]);
});

test('one journal page per day: write, earn the first flowers, then edit', async ({ page }) => {
  await open(page, eating);
  await goTo(page, 'Journal');
  const note = page.getByLabel('Your note');
  await note.fill('A calm synthetic day.');
  await page.getByRole('button', { name: '4 stars' }).click();
  await page.getByRole('button', { name: 'Save this page' }).click();
  const reward = page.locator('#rewardDialog');
  await expect(reward).toContainText('Sprout');
  await page.keyboard.press('Escape');
  await expect(reward).toContainText('Poppy');
  await page.keyboard.press('Escape');
  await expect(reward).toBeHidden();

  await page.getByRole('button', { name: 'Edit this page' }).click();
  await note.fill('A calm synthetic day, edited.');
  await page.getByRole('button', { name: 'Save changes' }).click();
  const { journal } = await saved(page);
  expect(journal).toHaveLength(1);
  expect(journal[0]).toMatchObject({ date: '2026-03-11', text: 'A calm synthetic day, edited.', rating: 4 });
});

test('an unfinished journal page survives a reload', async ({ page }) => {
  await open(page, eating);
  await goTo(page, 'Journal');
  await page.getByLabel('Your note').fill('Half a thought');
  await page.reload();
  await goTo(page, 'Journal');
  await expect(page.getByLabel('Your note')).toHaveValue('Half a thought');
});

test('water adds up for today and never goes below zero', async ({ page }) => {
  await open(page, { ...eating, water: { '2026-03-10': 500 } });
  await goTo(page, 'Progress');
  await page.getByText('Water log', { exact: true }).click();
  const more = page.getByRole('button', { name: '+ 250 ml' });
  const less = page.getByRole('button', { name: 'Remove 250 ml' });
  await more.click();
  await more.click();
  await expect(page.locator('#waterToday')).toHaveText('500 ml');
  await less.click();
  await less.click();
  await expect(less).toBeDisabled();
  expect((await saved(page)).water).toEqual({ '2026-03-10': 500, '2026-03-11': 0 });
});
