import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Button, ImageAnnotator } from '@frigate-nvr/image-annotator'

import image from '../../../src/stories/assets/back.jpg'
import { AnnotatorScenario, scenarios } from './scenarios'

// One page per scenario, chosen by ?scenario=<name>. Callbacks record their
// arguments on window.__calls for the browser tests. When the image has
// loaded and any setup steps have run, <html data-scenario-ready> is set.
//
// No Tailwind classes are used here, only inline styles, so the host's CSS
// comes entirely from the library's dist/.

declare global {
  interface Window {
    __calls: Record<'save' | 'delete' | 'back' | 'nextImage', unknown[][]>
  }
}

window.__calls = { save: [], delete: [], back: [], nextImage: [] }
const record =
  (name: keyof Window['__calls']) =>
  (...args: unknown[]) => {
    window.__calls[name].push(JSON.parse(JSON.stringify(args)) as unknown[])
  }

const ready = () => {
  document.documentElement.dataset.scenarioReady = 'true'
}

function Annotator({ scenario }: { scenario: AnnotatorScenario }) {
  // fixtures are created once per page: ImageAnnotator sorts falsePositives
  // in place
  const [fixtures] = useState(() => ({
    annotations: scenario.annotations(),
    suggestions: scenario.suggestions(),
    falsePositives: scenario.falsePositives(),
  }))

  useEffect(() => {
    const img = document.querySelector<HTMLImageElement>('img[alt="annotate"]')
    const editor = document.querySelector<HTMLElement>('[data-testid="image-annotator"]')
    if (!img || !editor) {
      throw new Error('annotator not rendered')
    }
    let cancelled = false
    const run = async () => {
      // let ImageAnnotator's own onLoad (resize, boxes) render first
      await new Promise((r) => requestAnimationFrame(r))
      await new Promise((r) => requestAnimationFrame(r))
      if (cancelled) return
      await scenario.setup?.(editor)
      ready()
    }
    if (img.complete && img.naturalWidth > 0) {
      void run()
    } else {
      img.addEventListener('load', () => void run(), { once: true })
    }
    return () => {
      cancelled = true
    }
  }, [scenario])

  return (
    <ImageAnnotator
      imageUrl={image}
      labels={scenario.labels}
      verifiedLabels={scenario.verifiedLabels ?? []}
      manageLabelUrl={scenario.manageLabelUrl}
      annotations={fixtures.annotations}
      suggestions={fixtures.suggestions}
      falsePositives={fixtures.falsePositives}
      save={record('save')}
      delete={record('delete')}
      back={record('back')}
      nextImage={record('nextImage')}
      userAnnotationCount={1}
    />
  )
}

const BUTTON_VARIANTS: [string, Omit<Parameters<typeof Button>[0], 'children'>][] = [
  ['default', {}],
  ['xs', { xs: true }],
  ['sm', { sm: true }],
  ['xl', { xl: true }],
  ['secondary', { secondary: true }],
  ['red', { red: true }],
  ['green', { green: true }],
  ['disabled', { disabled: true }],
  ['loading', { loading: true }],
  // combinations the annotator itself uses
  ['sm secondary', { sm: true, secondary: true }],
  ['sm green', { sm: true, green: true }],
  ['sm red', { sm: true, red: true }],
  ['sm disabled', { sm: true, disabled: true }],
  ['full', { full: true }],
]

function Buttons() {
  useEffect(ready, [])
  return (
    <div
      data-testid='buttons'
      style={{ display: 'grid', gap: 12, padding: 16, width: 480 }}
    >
      {BUTTON_VARIANTS.map(([name, props]) => (
        <div
          key={name}
          data-testid={`button-${name}`}
        >
          <Button {...props}>{name}</Button>
        </div>
      ))}
    </div>
  )
}

function Index() {
  useEffect(ready, [])
  return (
    <ul style={{ padding: 16 }}>
      {Object.entries(scenarios).map(([name, s]) => (
        <li key={name}>
          <a href={`?scenario=${name}`}>{name}</a>: {s.description}
        </li>
      ))}
    </ul>
  )
}

const name = new URLSearchParams(location.search).get('scenario')
const scenario = name ? scenarios[name] : undefined
if (name && !scenario) {
  throw new Error(`unknown scenario ${name}`)
}

createRoot(document.getElementById('root')!).render(
  !scenario ? (
    <Index />
  ) : scenario.kind === 'buttons' ? (
    <Buttons />
  ) : (
    <Annotator scenario={scenario} />
  )
)
