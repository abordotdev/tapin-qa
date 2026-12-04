import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.mjs',
  fullyParallel: false,
  workers: 1,
  // A retried pass is still reported as "flaky", so retries never hide a problem.
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4174',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'mobile-chromium', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } },
    {
      name: 'mobile-webkit',
      // WebKit runs several times slower than Chromium: slow stability checks before each tap,
      // plus retries when the fixed bottom menu covers a target scrolled to the screen edge.
      // The longest tests take about 28 s, too close to the default 30 s.
      timeout: 60000,
      use: { ...devices['iPhone 13'], defaultBrowserType: 'webkit' },
    },
  ],
});
