import { expect, test } from '@playwright/test'

import { openScenario } from './helpers'

// Visual baselines (docs/tailwind-4.md, step 5). Every scenario from the test
// hosts is captured on the tailwind3 host. The visual-tailwind4 project
// compares the tailwind4 host with those same tailwind3 baselines; it is not
// part of the normal run (see playwright.config.ts).
//
// Baselines are only generated and checked in the official Playwright Docker
// image (scripts/playwright-docker.sh), because font rendering differs
// between machines.

const ANNOTATOR_SCENARIOS = [
  'empty',
  'annotations',
  'suggestions',
  'false-positives',
  'all-boxes',
  'selected',
  'no-labels',
  'dialog-help',
  'dialog-label',
  'dialog-label-select-focused',
  'dialog-label-checkbox-focused',
  'dialog-verify',
  'dialog-delete-image',
  'dialog-delete-false-positive',
]

async function settle(page: import('@playwright/test').Page) {
  await page.evaluate(() => document.fonts.ready)
  // keep hover styles out of the picture
  await page.mouse.move(0, 0)
}

for (const name of ANNOTATOR_SCENARIOS) {
  test(name, async ({ page }) => {
    await openScenario(page, name)
    await settle(page)
    await expect(page).toHaveScreenshot(`${name}.png`)
  })
}

test('buttons', async ({ page }) => {
  await page.goto('/?scenario=buttons')
  await page.locator('html[data-scenario-ready]').waitFor()
  await settle(page)
  await expect(page.getByTestId('buttons')).toHaveScreenshot('buttons.png')
})
