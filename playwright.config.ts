import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000', trace: 'on-first-retry' },
  // one worker: workflow tests share a database and per-IP rate limits
  workers: 1,
  webServer: process.env.E2E_BASE_URL ? undefined : { command: process.env.E2E_DEV_SERVER ? 'npm run dev' : 'npm run build && npm run start', url: 'http://localhost:3000/api/health', timeout: 240_000, reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
