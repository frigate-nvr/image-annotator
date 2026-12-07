import { expect, test, type Page } from '@playwright/test'

import { LABELS, annotator, failsOnTailwind4UntilStep6, openScenario } from './helpers'

const VERIFY = 'Are all of the objects in this image labeled?'
const DELETE_IMAGE = 'Are you sure you want to delete this image?'
const DELETE_FP = 'Are you sure you want to delete this reported false positive?'

/** Selects a box with a real click, then clicks one of its controls. */
async function clickBoxControl(page: Page, label: string, control: 'delete' | 'edit') {
  const box = annotator(page).box(label)
  await box.locator('mark').click()
  await box.getByTestId(`bounding-box-${control}`).click()
}

async function expectNoDialog(page: Page) {
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

// Every dialog, opened and then clicked for real. On Tailwind 4, 1.0.14's
// dialog panels sit under the full-screen backdrop, so every click inside a
// dialog is caught by the backdrop and these fail (marked test.fail there).
test.describe('dialogs, clicked for real', () => {
  test('help: the ? button opens it and Close closes it', async ({ page }) => {
    failsOnTailwind4UntilStep6()
    const a = await openScenario(page, 'all-boxes')
    await page.getByRole('button', { name: '?' }).click()
    const dialog = a.dialog('Keyboard shortcuts')
    await expect(dialog).toBeVisible()

    await dialog.getByRole('button', { name: 'Close' }).click()
    await expectNoDialog(page)
  })

  test('verify: confirming saves with every label verified', async ({ page }) => {
    failsOnTailwind4UntilStep6()
    const a = await openScenario(page, 'all-boxes')
    await page.getByRole('button', { name: 'Verify & Save' }).click()
    const dialog = a.dialog(VERIFY)
    for (const label of LABELS) {
      await expect(dialog.getByText(label, { exact: true })).toBeVisible()
    }

    await dialog.getByRole('button', { name: 'Yes, all objects are labeled' }).click()

    await expectNoDialog(page)
    const { save } = await a.calls()
    expect(save).toHaveLength(1)
    const [boxes, suggestions, deleteFalsePositive, verified] = save[0]
    expect((boxes as { id: string }[]).map((b) => b.id)).toEqual([
      'ann-car',
      'ann-person',
      'ann-dog',
      'sug-package',
    ])
    expect(suggestions).toEqual(['sug-package'])
    expect(deleteFalsePositive).toBe(false)
    expect(verified).toEqual(LABELS)
  })

  test('verify: Cancel closes it without saving', async ({ page }) => {
    failsOnTailwind4UntilStep6()
    const a = await openScenario(page, 'all-boxes')
    await page.getByRole('button', { name: 'Verify & Save' }).click()

    await a.dialog(VERIFY).getByRole('button', { name: 'Cancel' }).click()

    await expectNoDialog(page)
    expect((await a.calls()).save).toEqual([])
  })

  test('delete image: confirming calls delete', async ({ page }) => {
    failsOnTailwind4UntilStep6()
    const a = await openScenario(page, 'all-boxes')
    await page.getByRole('button', { name: 'Delete' }).click()

    await a.dialog(DELETE_IMAGE).getByRole('button', { name: 'Yes, permanently delete' }).click()

    await expectNoDialog(page)
    expect((await a.calls()).delete).toEqual([[]])
  })

  test('delete image: Cancel closes it without deleting', async ({ page }) => {
    failsOnTailwind4UntilStep6()
    const a = await openScenario(page, 'all-boxes')
    await page.getByRole('button', { name: 'Delete' }).click()

    await a.dialog(DELETE_IMAGE).getByRole('button', { name: 'Cancel' }).click()

    await expectNoDialog(page)
    expect((await a.calls()).delete).toEqual([])
  })

  test('delete false positive: confirming removes it, and the save reports deleteFalsePositive', async ({
    page,
  }) => {
    failsOnTailwind4UntilStep6()
    const a = await openScenario(page, 'all-boxes')
    await clickBoxControl(page, 'cat', 'delete')

    await a
      .dialog(DELETE_FP)
      .getByRole('button', { name: 'Do not teach my model that this is not a cat' })
      .click()

    await expectNoDialog(page)
    await expect(a.box('cat')).toHaveCount(0)
    const [, , deleteFalsePositive] = await a.saveWithSpace()
    expect(deleteFalsePositive).toBe(true)
  })

  test('delete false positive: Cancel keeps it', async ({ page }) => {
    failsOnTailwind4UntilStep6()
    const a = await openScenario(page, 'all-boxes')
    await clickBoxControl(page, 'cat', 'delete')

    await a.dialog(DELETE_FP).getByRole('button', { name: 'Cancel' }).click()

    await expectNoDialog(page)
    await expect(a.box('cat')).toHaveCount(1)
    const [, , deleteFalsePositive] = await a.saveWithSpace()
    expect(deleteFalsePositive).toBe(false)
  })

  test('label: pick a label, tick Difficult?, save', async ({ page }) => {
    failsOnTailwind4UntilStep6()
    const a = await openScenario(page, 'all-boxes')
    await clickBoxControl(page, 'car', 'edit')
    const dialog = a.dialog('Annotate')
    const select = dialog.getByRole('combobox')
    await expect(select).toHaveValue('car')

    await select.selectOption('dog')
    await dialog.getByRole('checkbox', { name: 'Difficult?' }).check()
    await dialog.getByRole('button', { name: 'Save' }).click()

    await expectNoDialog(page)
    const [boxes] = await a.saveWithSpace()
    expect(boxes.find((b) => b.id === 'ann-car')).toMatchObject({
      label: 'dog',
      difficult: true,
    })
  })

  test('label: Cancel keeps the box as it was', async ({ page }) => {
    failsOnTailwind4UntilStep6()
    const a = await openScenario(page, 'all-boxes')
    await clickBoxControl(page, 'car', 'edit')
    const dialog = a.dialog('Annotate')

    await dialog.getByRole('combobox').selectOption('dog')
    await dialog.getByRole('button', { name: 'Cancel' }).click()

    await expectNoDialog(page)
    const [boxes] = await a.saveWithSpace()
    const car = boxes.find((b) => b.id === 'ann-car')
    expect(car?.label).toBe('car')
    expect(car?.difficult).toBeUndefined()
  })
})

// Esc is handled by Headless UI on the keyboard, so it works on both
// projects even while the backdrop catches clicks.
test.describe('Esc closes each dialog', () => {
  const dialogs: [string, string | RegExp, (page: Page) => Promise<void>][] = [
    ['help', 'Keyboard shortcuts', (page) => page.getByRole('button', { name: '?' }).click()],
    ['verify', VERIFY, (page) => page.getByRole('button', { name: 'Verify & Save' }).click()],
    ['delete image', DELETE_IMAGE, (page) => page.getByRole('button', { name: 'Delete' }).click()],
    ['delete false positive', DELETE_FP, (page) => clickBoxControl(page, 'cat', 'delete')],
    ['label', 'Annotate', (page) => clickBoxControl(page, 'car', 'edit')],
  ]

  for (const [name, title, open] of dialogs) {
    test(name, async ({ page }) => {
      const a = await openScenario(page, 'all-boxes')
      await open(page)
      await expect(a.dialog(title)).toBeVisible()

      await page.keyboard.press('Escape')

      await expectNoDialog(page)
      const calls = await a.calls()
      expect(calls.save).toEqual([])
      expect(calls.delete).toEqual([])
      await expect(page.getByTestId('bounding-box')).toHaveCount(5)
    })
  }
})
