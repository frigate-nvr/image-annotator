import { expect, test } from '@playwright/test'

import { drag, expectClose, openScenario, waitForStableBox } from './helpers'

// The "car" box in test/hosts/shared/fixtures.ts
const CAR = { x: 0.45, y: 0.4, w: 0.3, h: 0.3 }

// WebKit sometimes loses part of a synthetic mouse drag on a box (react-rnd /
// react-draggable): in 16 runs, 5 box moves and 1 top-left resize came up
// short by one or two 5px steps. Chromium and Firefox were exact every time.
// Skipped on WebKit until that is understood.
function fixmeOnWebKit() {
  test.fixme(
    test.info().project.name.endsWith('-webkit'),
    'WebKit sometimes loses part of a synthetic drag on a box'
  )
}

test.describe('moving and resizing', () => {
  test('dragging a box moves it', async ({ page }) => {
    fixmeOnWebKit()
    const a = await openScenario(page, 'annotations')
    const r = await a.imageRect()
    const car = await a.box('car').boundingBox()
    if (!car) throw new Error('car box not visible')
    const centre = { x: car.x + car.width / 2, y: car.y + car.height / 2 }

    await drag(page, centre, { x: centre.x + 50, y: centre.y + 30 })

    // the image itself does not pan
    expect(await a.imageRect()).toEqual(r)
    const [boxes] = await a.saveWithSpace()
    const saved = boxes.find((b) => b.id === 'ann-car')!
    expectClose(saved.x, CAR.x + 50 / r.width)
    expectClose(saved.y, CAR.y + 30 / r.height)
    expectClose(saved.w, CAR.w)
    expectClose(saved.h, CAR.h)
  })

  test('dragging the bottom-right handle resizes it', async ({ page }) => {
    const a = await openScenario(page, 'annotations')
    const r = await a.imageRect()
    const car = await a.box('car').boundingBox()
    if (!car) throw new Error('car box not visible')
    const corner = { x: car.x + car.width, y: car.y + car.height }

    await drag(page, corner, { x: corner.x + 40, y: corner.y + 20 })

    const [boxes] = await a.saveWithSpace()
    const saved = boxes.find((b) => b.id === 'ann-car')!
    expectClose(saved.x, CAR.x)
    expectClose(saved.y, CAR.y)
    expectClose(saved.w, CAR.w + 40 / r.width)
    expectClose(saved.h, CAR.h + 20 / r.height)
  })

  test('dragging the top-left handle resizes it from that corner, keeping the opposite corner fixed', async ({
    page,
  }) => {
    // In 1.0.14 the top-left corner moved by the drag times the zoom scale
    // (react-rnd's position under `scale`), so the opposite corner drifted by
    // about 10% of the drag.
    fixmeOnWebKit()
    const a = await openScenario(page, 'annotations')
    const r = await a.imageRect()
    const car = await a.box('car').boundingBox()
    if (!car) throw new Error('car box not visible')

    await drag(page, { x: car.x, y: car.y }, { x: car.x - 30, y: car.y - 25 })

    const [boxes] = await a.saveWithSpace()
    const saved = boxes.find((b) => b.id === 'ann-car')!
    expectClose(saved.x, CAR.x - 30 / r.width)
    expectClose(saved.y, CAR.y - 25 / r.height)
    expectClose(saved.w, CAR.w + 30 / r.width)
    expectClose(saved.h, CAR.h + 25 / r.height)
    // the bottom-right corner has not moved
    expectClose(saved.x + saved.w, CAR.x + CAR.w)
    expectClose(saved.y + saved.h, CAR.y + CAR.h)
  })

  test('arrow keys move by 5 screen pixels at the current zoom, including right after zooming', async ({
    page,
  }) => {
    // In 1.0.14 the step size came from the zoom scale at the last render, so
    // the first arrow key after a zoom used the old scale.
    const a = await openScenario(page, 'annotations')
    await a.press('Tab')
    await expect(a.box('car').getByTestId('bounding-box-delete')).toBeVisible()
    const before = await a.imageRect()

    await page.getByRole('button', { name: 'Zoom in' }).click()
    await expect.poll(async () => (await a.imageRect()).width).toBeGreaterThan(before.width * 1.2)
    await waitForStableBox(a.image)
    const zoomed = await a.imageRect()

    await a.press('ArrowRight')
    const [boxes] = await a.saveWithSpace()
    const saved = boxes.find((b) => b.id === 'ann-car')!
    expectClose(saved.x, CAR.x + 5 / zoomed.width, 0.0005)
  })

  test('arrow keys move the selected box, and Shift+arrows resize it, by 5 screen pixels', async ({
    page,
  }) => {
    const a = await openScenario(page, 'annotations')
    const r = await a.imageRect()
    // Tab selects the largest box, "car"
    await a.press('Tab')
    await expect(a.box('car').getByTestId('bounding-box-delete')).toBeVisible()

    await a.press('ArrowRight')
    await a.press('ArrowRight')
    await a.press('ArrowDown')
    await a.press('ArrowLeft')
    await a.press('ArrowDown')
    await a.press('ArrowUp')
    let [boxes] = await a.saveWithSpace()
    let saved = boxes.find((b) => b.id === 'ann-car')!
    expectClose(saved.x, CAR.x + 5 / r.width)
    expectClose(saved.y, CAR.y + 5 / r.height)
    expectClose(saved.w, CAR.w)
    expectClose(saved.h, CAR.h)

    await a.press('Shift+ArrowRight')
    await a.press('Shift+ArrowDown')
    await a.press('Shift+ArrowDown')
    await a.press('Shift+ArrowUp')
    await a.press('Shift+ArrowDown')
    await a.press('Shift+ArrowLeft')
    await a.press('Shift+ArrowRight')
    ;[boxes] = await a.saveWithSpace()
    saved = boxes.find((b) => b.id === 'ann-car')!
    expectClose(saved.x, CAR.x + 5 / r.width)
    expectClose(saved.y, CAR.y + 5 / r.height)
    expectClose(saved.w, CAR.w + 5 / r.width)
    expectClose(saved.h, CAR.h + 10 / r.height)
  })

  test('arrow keys keep the box inside the image', async ({ page }) => {
    const a = await openScenario(page, 'annotations')
    await a.press('Tab')
    for (let i = 0; i < 120; i++) {
      await a.press('ArrowRight')
    }
    const [boxes] = await a.saveWithSpace()
    const saved = boxes.find((b) => b.id === 'ann-car')!
    expectClose(saved.x + saved.w, 1, 1e-9)
  })
})
