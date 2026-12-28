import { defineConfig, devices } from '@playwright/test';

const iPhone = devices['iPhone 13'];

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:8080',
    locale: 'en-GB',
    timezoneId: 'Asia/Jakarta',
    // Only offline.spec.js needs the service worker; elsewhere it would only add caching between tests.
    serviceWorkers: 'block',
    contextOptions: { reducedMotion: 'reduce' },
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'python3 -m http.server 8080',
    url: 'http://localhost:8080/index.html',
    reuseExistingServer: !process.env.CI,
    stderr: 'ignore',
  },
  projects: [
    { name: 'iphone-safari', use: { ...iPhone } },
    { name: 'iphone-size-chrome', use: { ...iPhone, defaultBrowserType: 'chromium' } },
    { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'] } },
  ],
});
