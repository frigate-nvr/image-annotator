import { expect, test } from '@playwright/test'

import { drag, expectClose, openScenario } from './helpers'

test.describe('drawing', () => {
  test('a box dragged in create mode is saved with the selected label and normalised coordinates', async ({
    page,
  }) => {
    const a = await openScenario(page, 'empty')
    await a.press('w')
    await drag(page, await a.at(0.2, 0.3), await a.at(0.5, 0.7))

    const [boxes] = await a.saveWithSpace()
    expect(boxes).toHaveLength(1)
    const [box] = boxes
    // the first label that is not verified (nothing is verified here)
    expect(box).toMatchObject({ label: 'person', difficult: false })
    // new boxes get Date.now() as their id
    expect(box.id).toMatch(/^\d{13}$/)
    expectClose(box.x, 0.2)
    expectClose(box.y, 0.3)
    expectClose(box.w, 0.3)
    expectClose(box.h, 0.4)
  })

  test('dragging up and to the left gives the same box', async ({ page }) => {
    const a = await openScenario(page, 'empty')
    await a.press('w')
    await drag(page, await a.at(0.5, 0.7), await a.at(0.2, 0.3))

    const [[box]] = await a.saveWithSpace()
    expectClose(box.x, 0.2)
    expectClose(box.y, 0.3)
    expectClose(box.w, 0.3)
    expectClose(box.h, 0.4)
  })

  test('the Add button starts create mode too, and drawing ends it with the new box selected', async ({
    page,
  }) => {
    const a = await openScenario(page, 'empty')
    await page.getByRole('button', { name: 'Add (w)' }).click()
    await drag(page, await a.at(0.1, 0.1), await a.at(0.3, 0.3))

    const box = page.getByTestId('bounding-box')
    await expect(box).toHaveCount(1)
    await expect(box.getByTestId('bounding-box-delete')).toBeVisible()
    // create mode has ended, so a second drag draws nothing
    await drag(page, await a.at(0.6, 0.6), await a.at(0.8, 0.8))
    await expect(page.getByTestId('bounding-box')).toHaveCount(1)
  })

  test('a click without a drag adds nothing', async ({ page }) => {
    const a = await openScenario(page, 'empty')
    await a.press('w')
    const p = await a.at(0.5, 0.5)
    await page.mouse.click(p.x, p.y)

    await expect(page.getByTestId('bounding-box')).toHaveCount(0)
    const [boxes] = await a.saveWithSpace()
    expect(boxes).toEqual([])
  })

  test('drawing to the far edge of the image stays within 0–1', async ({ page }) => {
    const a = await openScenario(page, 'empty')
    const r = await a.imageRect()
    await a.press('w')
    await drag(page, await a.at(0.8, 0.8), { x: r.x + r.width - 0.5, y: r.y + r.height - 0.5 })

    const [[box]] = await a.saveWithSpace()
    expectClose(box.x, 0.8)
    expectClose(box.y, 0.8)
    expect(box.x + box.w).toBeLessThanOrEqual(1)
    expect(box.y + box.h).toBeLessThanOrEqual(1)
    expect(box.x + box.w).toBeGreaterThan(0.995)
    expect(box.y + box.h).toBeGreaterThan(0.995)
  })

  test('releasing past the image edge leaves the box unfinished until the next click on the image', async ({
    page,
  }) => {
    // NOTE (1.0.14): the mouse handlers are on the element that wraps the
    // image, which is exactly the image's size, so a release outside the image
    // is never seen. The draft box keeps following the pointer and has no
    // label, so Space opens the label dialog instead of saving; the next click
    // on the image finishes it there. The clamping to 0–1 in onMouseUp is
    // therefore not reachable this way. Described as it is today; raised
    // separately (docs/tailwind-4.md expected clamping here).
    const a = await openScenario(page, 'empty')
    const r = await a.imageRect()
    await a.press('w')
    await drag(page, await a.at(0.8, 0.8), { x: r.x + r.width + 30, y: r.y + r.height + 20 })

    const box = page.getByTestId('bounding-box')
    await expect(box).toHaveCount(1)
    await expect(box.locator('mark')).toHaveText('')

    const p = await a.at(0.9, 0.9)
    await page.mouse.move(p.x, p.y, { steps: 5 })
    await page.mouse.down()
    await page.mouse.up()

    const [[saved]] = await a.saveWithSpace()
    expect(saved.label).toBe('person')
    expectClose(saved.x, 0.8)
    expectClose(saved.y, 0.8)
    expectClose(saved.w, 0.1)
    expectClose(saved.h, 0.1)
  })
})

test.describe('zoom', () => {
  test('a box drawn after zooming in is saved in image coordinates', async ({ page }) => {
    const a = await openScenario(page, 'empty')
    const before = await a.imageRect()

    await page.getByRole('button', { name: 'Zoom in' }).click()
    // the zoom animates; wait until the image stops changing size
    await expect.poll(async () => (await a.imageRect()).width).toBeGreaterThan(before.width * 1.2)
    let last = 0
    await expect
      .poll(
        async () => {
          const w = (await a.imageRect()).width
          const stable = w === last
          last = w
          return stable
        },
        { intervals: [100] }
      )
      .toBe(true)
    const zoomed = await a.imageRect()

    // two points on screen, inside the visible part of the image
    const from = { x: 500, y: 300 }
    const to = { x: 800, y: 550 }
    const expected = {
      x: (from.x - zoomed.x) / zoomed.width,
      y: (from.y - zoomed.y) / zoomed.height,
      w: (to.x - from.x) / zoomed.width,
      h: (to.y - from.y) / zoomed.height,
    }
    for (const v of Object.values(expected)) {
      expect(v).toBeGreaterThan(0)
      expect(v).toBeLessThan(1)
    }

    await a.press('w')
    await drag(page, from, to)

    const [[box]] = await a.saveWithSpace()
    expectClose(box.x, expected.x)
    expectClose(box.y, expected.y)
    expectClose(box.w, expected.w)
    expectClose(box.h, expected.h)
    // the same drag without zoom would have covered a larger part of the image
    expect(box.w).toBeLessThan((to.x - from.x) / before.width)
  })
})
