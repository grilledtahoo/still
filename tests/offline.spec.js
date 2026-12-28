import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { test, expect, saved, goTo, fasting, expectCountdown } from './helpers.js';

test.use({ serviceWorkers: 'allow' });

const root = join(import.meta.dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };

test('the app opens and keeps working when the server cannot be reached', async ({ page }) => {
  // Its own server, so it can really go away without touching the other tests.
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    try {
      const file = await readFile(join(root, path === '/' ? 'index.html' : path));
      res.writeHead(200, { 'content-type': types[extname(path)] ?? 'text/html' }).end(file);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(done => server.listen(0, 'localhost', done));
  const url = 'http://localhost:' + server.address().port + '/';
  try {
    await page.goto(url);
    await page.evaluate(state => localStorage.setItem('still.fasting.v1', state), JSON.stringify(fasting));
    // Reloading while the service worker is still installing can leave the new page without it in Safari's engine.
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
  } finally {
    server.closeAllConnections();
    await new Promise(done => server.close(done));
  }

  await page.reload();
  await expectCountdown(page, 10);
  await goTo(page, 'Journal');
  await page.getByLabel('Your note').fill('Written offline.');
  await page.getByRole('button', { name: 'Save this page' }).click();
  await page.reload();
  expect(await saved(page)).toMatchObject({ active: fasting.active, journal: [{ text: 'Written offline.' }] });
});
