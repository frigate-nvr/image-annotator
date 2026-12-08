import type { Annotation, FalsePositive } from '@frigate-nvr/image-annotator'

import { annotations, falsePositives, labels, suggestions } from './fixtures'

export interface AnnotatorScenario {
  kind: 'annotator'
  description: string
  labels: string[]
  verifiedLabels?: string[]
  manageLabelUrl?: string
  annotations: () => Annotation[]
  suggestions: () => Annotation[]
  falsePositives: () => FalsePositive[]
  /** Steps run once the image has loaded, to reach the state to show. */
  setup?: (editor: HTMLElement) => Promise<void>
}

export interface ButtonsScenario {
  kind: 'buttons'
  description: string
}

export type Scenario = AnnotatorScenario | ButtonsScenario

const none = () => []

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

/** Waits for `find` to return an element (React renders asynchronously). */
async function waitFor<T extends Element>(find: () => T | null | undefined): Promise<T> {
  for (let i = 0; i < 300; i++) {
    const found = find()
    if (found) {
      return found
    }
    await nextFrame()
  }
  throw new Error('scenario setup: element not found')
}

// Setup drives the component the way a user would, with DOM events, so that
// the page opens in the state being shown. This works regardless of the
// Tailwind version: no click has to get past a dialog backdrop. Browser tests
// do the real clicking.
function press(editor: HTMLElement, code: string, init: KeyboardEventInit = {}) {
  editor.focus()
  editor.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, ...init }))
}

function boxLabelled(label: string) {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-testid="bounding-box"]')).find(
    (b) => b.querySelector('mark')?.textContent === label
  )
}

function buttonNamed(name: string) {
  return Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === name)
}

function dialog() {
  return document.querySelector<HTMLElement>('[role="dialog"]')
}

async function selectFirstBox(editor: HTMLElement) {
  press(editor, 'Tab')
  await nextFrame()
}

async function openLabelDialog(editor: HTMLElement) {
  await selectFirstBox(editor)
  const box = await waitFor(() => boxLabelled('car'))
  // Tab selects the largest box first, which is "car"
  box.querySelector<HTMLElement>('[data-testid="bounding-box-edit"]')?.click()
  await waitFor(() => dialog()?.querySelector('select'))
}

async function clickToolbar(name: string) {
  ;(await waitFor(() => buttonNamed(name))).click()
  await waitFor(dialog)
}

const withBoxes = {
  labels,
  annotations,
  suggestions,
  falsePositives,
} as const

export const scenarios: Record<string, Scenario> = {
  empty: {
    kind: 'annotator',
    description: 'Empty image',
    labels,
    annotations: none,
    suggestions: none,
    falsePositives: none,
  },
  annotations: {
    kind: 'annotator',
    description: 'Annotations, including one difficult box',
    labels,
    annotations,
    suggestions: none,
    falsePositives: none,
  },
  suggestions: {
    kind: 'annotator',
    description: 'Suggestions',
    labels,
    annotations: none,
    suggestions,
    falsePositives: none,
  },
  'false-positives': {
    kind: 'annotator',
    description: 'False positives',
    labels,
    annotations: none,
    suggestions: none,
    falsePositives,
  },
  'all-boxes': {
    kind: 'annotator',
    description: 'Annotations, suggestions and false positives together',
    ...withBoxes,
  },
  selected: {
    kind: 'annotator',
    description: 'A selected box',
    ...withBoxes,
    setup: selectFirstBox,
  },
  'no-labels': {
    kind: 'annotator',
    description: 'No labels (create mode disabled)',
    labels: [],
    annotations,
    suggestions: none,
    falsePositives: none,
  },
  'dialog-help': {
    kind: 'annotator',
    description: 'Keyboard shortcuts dialog',
    ...withBoxes,
    setup: async (editor) => {
      press(editor, 'Slash', { key: '?', shiftKey: true })
      await waitFor(dialog)
    },
  },
  'dialog-label': {
    kind: 'annotator',
    description: 'Label (Annotate) dialog',
    ...withBoxes,
    manageLabelUrl: 'https://example.com/labels',
    setup: async (editor) => {
      await openLabelDialog(editor)
      // Headless UI focuses the first focusable element; move focus off the
      // form controls so this page shows them unfocused
      ;(document.activeElement as HTMLElement | null)?.blur()
    },
  },
  'dialog-label-select-focused': {
    kind: 'annotator',
    description: 'Label dialog with the <select> focused',
    ...withBoxes,
    setup: async (editor) => {
      await openLabelDialog(editor)
      dialog()?.querySelector('select')?.focus()
    },
  },
  'dialog-label-checkbox-focused': {
    kind: 'annotator',
    description: 'Label dialog with the Difficult? checkbox focused',
    ...withBoxes,
    setup: async (editor) => {
      await openLabelDialog(editor)
      dialog()?.querySelector<HTMLInputElement>('input[type="checkbox"]')?.focus()
    },
  },
  'dialog-verify': {
    kind: 'annotator',
    description: 'Verify dialog',
    ...withBoxes,
    setup: () => clickToolbar('Verify & Save'),
  },
  'dialog-delete-image': {
    kind: 'annotator',
    description: 'Delete image dialog',
    ...withBoxes,
    setup: () => clickToolbar('Delete'),
  },
  'dialog-delete-false-positive': {
    kind: 'annotator',
    description: 'Delete false positive dialog',
    ...withBoxes,
    setup: async () => {
      const falsePositive = await waitFor(() => boxLabelled('cat'))
      falsePositive.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
      falsePositive.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0 }))
      await nextFrame()
      falsePositive.querySelector<HTMLElement>('[data-testid="bounding-box-delete"]')?.click()
      await waitFor(dialog)
    },
  },
  buttons: {
    kind: 'buttons',
    description: 'Every Button variant',
  },
}
