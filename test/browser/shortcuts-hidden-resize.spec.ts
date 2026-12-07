import { expect, test, type Page } from '@playwright/test'

import { annotations, falsePositives, suggestions } from '../hosts/shared/fixtures'
import { annotator, openScenario, waitForStableBox } from './helpers'

test.describe('shortcuts help', () => {
  test('? opens it, and it lists every shortcut', async ({ page }) => {
    const a = await openScenario(page, 'all-boxes')
    await a.press('Shift+Slash')

    const dialog = a.dialog('Keyboard shortcuts')
    await expect(dialog).toBeVisible()
    // the list is a grid of cells: each action followed by its keys
    const rows = await dialog
      .getByText('Shortcut help', { exact: true })
      .locator('..')
      .evaluate((grid) => Array.from(grid.children, (c) => c.textContent?.trim()))
    expect(rows).toEqual([
      'Shortcut help',
      '?',
      'Add Box',
      'w',
      'Mark Difficult',
      'd',
      'Cycle Label',
      's',
      'Previous Label',
      'Shift + s',
      'Select Next Box',
      'Tab',
      'Delete Box',
      'Del',
      'Deselect/Cancel',
      'Esc',
      'Move Box',
      '← ↑ → ↓',
      'Resize Box',
      'Shift + ← ↑ → ↓',
      'Toggle Unselected Boxes',
      'f',
      'Verify and Save',
      'Spacebar',
    ])
  })
})

/**
 * What is drawn on top at the centre of the box labelled `label`: "box <label>"
 * or "image". react-zoom-pan-pinch gives images `pointer-events: none`, so
 * where the image is on top, elementFromPoint returns the element wrapping it.
 */
async function topmostAtCentreOf(page: Page, label: string) {
  const box = await annotator(page).box(label).boundingBox()
  if (!box) throw new Error(`${label} box not visible`)
  return page.evaluate(
    ([x, y]) => {
      const el = document.elementFromPoint(x, y)
      const owner = el?.closest('[data-testid="bounding-box"]')
      if (owner) return `box ${owner.querySelector('mark')?.textContent}`
      const image = document.querySelector('img[alt="annotate"]')
      if (el === image || el === image?.parentElement) return 'image'
      return el?.outerHTML.slice(0, 80)
    },
    [box.x + box.width / 2, box.y + box.height / 2]
  )
}

test.describe('hidden boxes', () => {
  test('f hides unselected boxes behind the image, and shows them again', async ({ page }) => {
    // "selected": all boxes, with "car" selected
    const a = await openScenario(page, 'selected')
    const others = ['person', 'dog', 'package', 'cat']
    for (const label of [...others, 'car']) {
      expect(await topmostAtCentreOf(page, label)).toBe(`box ${label}`)
    }

    await a.press('f')
    for (const label of others) {
      expect(await topmostAtCentreOf(page, label)).toBe('image')
    }
    expect(await topmostAtCentreOf(page, 'car')).toBe('box car')

    await a.press('f')
    for (const label of [...others, 'car']) {
      expect(await topmostAtCentreOf(page, label)).toBe(`box ${label}`)
    }
  })
})

test.describe('resizing the window', () => {
  const fixtures = [...annotations(), ...suggestions(), ...falsePositives()]

  async function expectBoxesAligned(page: Page) {
    const a = annotator(page)
    const r = await a.imageRect()
    for (const f of fixtures) {
      const box = await a.box(f.label!).boundingBox()
      expect(box, f.label).not.toBeNull()
      const expected = {
        x: r.x + f.x * r.width,
        y: r.y + f.y * r.height,
        width: f.w * r.width,
        height: f.h * r.height,
      }
      for (const k of ['x', 'y', 'width', 'height'] as const) {
        expect(Math.abs(box![k] - expected[k]), `${f.label} ${k}`).toBeLessThanOrEqual(1.5)
      }
    }
  }

  /**
   * Resizes the window and waits for the annotator's debounced (200ms) resize
   * handler, which sets the image's inline width. Until then the image is
   * squeezed by the preflight's `img { max-width: 100% }` while the boxes keep
   * their old positions, so they are briefly out of line.
   */
  async function resizeWindow(page: Page, width: number, height: number) {
    const image = annotator(page).image
    const before = await image.getAttribute('style')
    await page.setViewportSize({ width, height })
    await expect.poll(() => image.getAttribute('style')).not.toBe(before)
    await waitForStableBox(image)
  }

  test('boxes stay aligned with the image', async ({ page }) => {
    const a = await openScenario(page, 'all-boxes')
    const initial = await a.imageRect()
    await expectBoxesAligned(page)

    await resizeWindow(page, 900, 600)
    expect((await a.imageRect()).width).toBeLessThan(initial.width - 100)
    await expectBoxesAligned(page)

    await resizeWindow(page, 1440, 900)
    expect((await a.imageRect()).width).toBeGreaterThan(initial.width)
    await expectBoxesAligned(page)
  })
})
