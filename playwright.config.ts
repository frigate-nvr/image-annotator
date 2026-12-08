import { defineConfig, devices } from '@playwright/test'

// Browser tests (test/browser) run against both test hosts (test/hosts), which
// render the built library: run `npm run build` and `npm run hosts:install`
// first. See docs/tailwind-4.md, step 4.
const CI = !!process.env.CI

export default defineConfig({
  testDir: 'test/browser',
  fullyParallel: true,
  forbidOnly: CI,
  // no retries: a flaky test is a bug, and retries would blur test.fail()
  retries: 0,
  workers: CI ? 2 : undefined,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1280, height: 800 },
    locale: 'en-US',
    timezoneId: 'UTC',
    trace: 'retain-on-failure',
    // A click on an element covered by something else (the Tailwind 4 dialog
    // backdrop) waits this long before failing.
    actionTimeout: 5_000,
  },
  // tailwind3 and tailwind4 are Chromium; the -firefox and -webkit projects
  // run the same specs in the other engines.
  projects: [
    { name: 'tailwind3', use: { baseURL: 'http://localhost:5301' } },
    { name: 'tailwind4', use: { baseURL: 'http://localhost:5302' } },
    ...(['firefox', 'webkit'] as const).flatMap((engine) => {
      const device = engine === 'firefox' ? devices['Desktop Firefox'] : devices['Desktop Safari']
      return [
        {
          name: `tailwind3-${engine}`,
          use: {
            ...device,
            viewport: { width: 1280, height: 800 },
            baseURL: 'http://localhost:5301',
          },
        },
        {
          name: `tailwind4-${engine}`,
          use: {
            ...device,
            viewport: { width: 1280, height: 800 },
            baseURL: 'http://localhost:5302',
          },
        },
      ]
    }),
  ],
  webServer: [
    {
      command: 'npm run host:tw3',
      url: 'http://localhost:5301',
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
    {
      command: 'npm run host:tw4',
      url: 'http://localhost:5302',
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
  ],
})
