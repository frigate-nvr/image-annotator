import { expect, test } from '@playwright/test'

import { drag, expectClose, openScenario } from './helpers'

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

  test('dragging the top-left handle grows the box, but moves its corner by the drag times the zoom scale', async ({
    page,
  }) => {
    // NOTE (1.0.14): the box grows by the full drag, but its top-left corner
    // moves by the drag times the zoom scale (0.9, set when the image loads),
    // so the opposite corner drifts by about 10% of the drag. This comes from
    // react-rnd's handling of `scale` with top/left handles. Described as it
    // is today; raised separately.
    fixmeOnWebKit()
    const SCALE = 0.9
    const a = await openScenario(page, 'annotations')
    const r = await a.imageRect()
    const car = await a.box('car').boundingBox()
    if (!car) throw new Error('car box not visible')

    await drag(page, { x: car.x, y: car.y }, { x: car.x - 30, y: car.y - 25 })

    const [boxes] = await a.saveWithSpace()
    const saved = boxes.find((b) => b.id === 'ann-car')!
    expectClose(saved.w, CAR.w + 30 / r.width)
    expectClose(saved.h, CAR.h + 25 / r.height)
    expectClose(saved.x, CAR.x - (30 * SCALE) / r.width)
    expectClose(saved.y, CAR.y - (25 * SCALE) / r.height)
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
