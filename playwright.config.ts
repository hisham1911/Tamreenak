import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: {
    timeout: 12_000,
  },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5173',
    locale: 'ar-EG',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    serviceWorkers: 'allow',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  webServer: [
    {
      command: 'pnpm dev:api',
      url: 'http://localhost:5175/health',
      // Never kill a dev server that is already running locally. Playwright
      // terminates whatever owns the port when this is false, which used to
      // take down `pnpm dev` in the middle of a session. On CI the ports are
      // free, so the server is started normally.
      reuseExistingServer: true,
      timeout: 60_000,
      env: {
        DEV_API_DB_PATH: 'services/dev-api/data/e2e.sqlite',
      },
    },
    {
      command: 'pnpm --filter @tamreenak/patient preview',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
      timeout: 60_000,
    },
    {
      command: 'pnpm --filter @tamreenak/clinic preview',
      url: 'http://localhost:5174',
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
});
