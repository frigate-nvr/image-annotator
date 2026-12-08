import { defineConfig, devices } from '@playwright/test'

// Browser tests (test/browser) run against both test hosts (test/hosts), which
// render the built library: run `npm run build` and `npm run hosts:install`
// first. See docs/tailwind-4.md, step 4.
const CI = !!process.env.CI

// Visual tests only run where baselines are made: the official Playwright
// Docker image (scripts/playwright-docker.sh sets VISUAL=1), locally and in CI.
const VISUAL = !!process.env.VISUAL

const visualProject = (name: string, baseURL: string) => ({
  name,
  testMatch: 'visual.spec.ts',
  use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, baseURL },
})

export default defineConfig({
  testDir: 'test/browser',
  testIgnore: VISUAL ? [] : ['visual.spec.ts'],
  // One set of baselines, made on the tailwind3 host. Leaving the project name
  // out of the path is what lets visual-tailwind4 compare against them.
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  expect: {
    toHaveScreenshot: {
      // An absolute number of pixels, not a ratio: 0.2% of the page would be
      // enough to let real layout changes through (text wrapping onto a
      // second line).
      maxDiffPixels: 50,
      animations: 'disabled',
      caret: 'hide',
    },
  },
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
    { name: 'tailwind3', testIgnore: 'visual.spec.ts', use: { baseURL: 'http://localhost:5301' } },
    { name: 'tailwind4', testIgnore: 'visual.spec.ts', use: { baseURL: 'http://localhost:5302' } },
    ...(['firefox', 'webkit'] as const).flatMap((engine) => {
      const device = engine === 'firefox' ? devices['Desktop Firefox'] : devices['Desktop Safari']
      return [
        {
          name: `tailwind3-${engine}`,
          testIgnore: 'visual.spec.ts',
          use: {
            ...device,
            viewport: { width: 1280, height: 800 },
            baseURL: 'http://localhost:5301',
          },
        },
        {
          name: `tailwind4-${engine}`,
          testIgnore: 'visual.spec.ts',
          use: {
            ...device,
            viewport: { width: 1280, height: 800 },
            baseURL: 'http://localhost:5302',
          },
        },
      ]
    }),
    // Makes and checks the baselines.
    ...(VISUAL ? [visualProject('visual-tailwind3', 'http://localhost:5301')] : []),
    // Compares the tailwind4 host with the tailwind3 baselines. Never run it
    // with --update-snapshots: it would overwrite them. Run it on its own with
    // `npm run test:visual:tailwind4`.
    ...(VISUAL && process.env.VISUAL_TAILWIND4
      ? [visualProject('visual-tailwind4', 'http://localhost:5302')]
      : []),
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
