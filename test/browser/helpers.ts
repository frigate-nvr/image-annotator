import { expect, test, type Locator, type Page } from '@playwright/test'

type Calls = Record<'save' | 'delete' | 'back' | 'nextImage', unknown[][]>

declare global {
  interface Window {
    __calls: Calls
  }
}

export interface SavedBox {
  id: string
  x: number
  y: number
  w: number
  h: number
  label?: string
  difficult?: boolean
  suggestion?: boolean
}

export type SaveCall = [SavedBox[], string[], boolean, string[]]

export const LABELS = ['person', 'car', 'dog', 'package']

/** Opens a scenario page (test/hosts/shared/scenarios.ts) and waits until it is ready. */
export async function openScenario(page: Page, name: string) {
  await page.goto(`/?scenario=${name}`)
  await page.locator('html[data-scenario-ready]').waitFor()
  return annotator(page)
}

export function annotator(page: Page) {
  const image = page.getByRole('img', { name: 'annotate' })
  const editor = page.getByTestId('image-annotator')

  const imageRect = async () => {
    const rect = await image.boundingBox()
    if (!rect) throw new Error('image not visible')
    return rect
  }

  return {
    image,
    editor,
    imageRect,
    /** Focuses the editor (which handles the shortcuts) and presses `key`. */
    press: async (key: string) => {
      await editor.focus()
      await page.keyboard.press(key)
    },
    calls: () => page.evaluate(() => window.__calls),
    /** Presses Space and returns the arguments of the resulting save. */
    saveWithSpace: async (): Promise<SaveCall> => {
      const before = (await page.evaluate(() => window.__calls.save.length)) as number
      await editor.focus()
      await page.keyboard.press('Space')
      await expect.poll(() => page.evaluate(() => window.__calls.save.length)).toBe(before + 1)
      return (await page.evaluate(() => window.__calls.save.at(-1))) as SaveCall
    },
    box: (label: string): Locator =>
      page
        .getByTestId('bounding-box')
        .filter({ has: page.locator('mark', { hasText: new RegExp(`^${label}$`) }) }),
    /** Screen position of a point given as fractions of the displayed image. */
    at: async (fx: number, fy: number) => {
      const r = await imageRect()
      return { x: r.x + r.width * fx, y: r.y + r.height * fy }
    },
    dialog: (name: string | RegExp) => page.getByRole('dialog', { name }),
  }
}

/** Waits until an element stops moving (zoom animates). */
export async function waitForStableBox(locator: Locator) {
  let last = ''
  await expect
    .poll(
      async () => {
        const now = JSON.stringify(await locator.boundingBox())
        const stable = now === last
        last = now
        return stable
      },
      { intervals: [100] }
    )
    .toBe(true)
}

/** Drags with the mouse from one screen point to another. */
export async function drag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number }
) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 10 })
  await page.mouse.up()
}

/**
 * Marks a dialog-clicking test as an expected failure on the tailwind4
 * project. With 1.0.14's classes, Tailwind 4 draws the dialog panels under the
 * full-screen backdrop, which catches every click: see docs/tailwind-4.md,
 * "What goes wrong under Tailwind 4". Step 6 of that document fixes the
 * classes and removes these markers.
 */
export function failsOnTailwind4UntilStep6() {
  test.fail(
    test.info().project.name.startsWith('tailwind4'),
    'docs/tailwind-4.md: dialog panels are drawn under the backdrop on Tailwind 4'
  )
}

/** Normalised coordinates are compared within this tolerance (about 1px). */
export const CLOSE = 0.002

export function expectClose(actual: number, expected: number, tolerance = CLOSE) {
  expect(Math.abs(actual - expected), `${actual} ≈ ${expected}`).toBeLessThanOrEqual(tolerance)
}
