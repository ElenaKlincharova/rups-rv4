import { defineConfig, devices } from '@playwright/test';

// E2E testi tečejo proti zagnani aplikaciji (docker compose up --build -d)
export default defineConfig({
  testDir: './tests',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  // Testi si delijo isto bazo, zato tečejo eden za drugim
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    viewport: { width: 1300, height: 900 },
  },
  projects: [
    {
      name: 'chromium',
      // E2E_CHANNEL=chrome uporabi nameščen Google Chrome namesto Playwrightovega Chromiuma
      use: { ...devices['Desktop Chrome'], viewport: { width: 1300, height: 900 }, channel: process.env.E2E_CHANNEL },
    },
  ],
});