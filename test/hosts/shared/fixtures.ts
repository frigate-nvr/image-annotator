import type { Annotation, FalsePositive } from '@frigate-nvr/image-annotator'

// The same fixtures are used by both hosts. Coordinates are normalised to the
// image (src/stories/assets/back.jpg, 1280x720). Every box has a distinct
// label, and areas differ so the Tab order (largest first) is car, person,
// dog, package. Each test gets fresh copies,
// because ImageAnnotator sorts falsePositives in place.

export const labels = ['person', 'car', 'dog', 'package']

export const annotations = (): Annotation[] => [
  { id: 'ann-person', x: 0.1, y: 0.2, w: 0.15, h: 0.5, label: 'person' },
  { id: 'ann-car', x: 0.45, y: 0.4, w: 0.3, h: 0.3, label: 'car' },
  {
    id: 'ann-dog',
    x: 0.3,
    y: 0.65,
    w: 0.1,
    h: 0.12,
    label: 'dog',
    difficult: true,
  },
]

export const suggestions = (): Annotation[] => [
  {
    id: 'sug-package',
    x: 0.8,
    y: 0.6,
    w: 0.08,
    h: 0.1,
    label: 'package',
    suggestion: true,
  },
]

export const falsePositives = (): FalsePositive[] => [
  { id: 'fp-cat', x: 0.6, y: 0.1, w: 0.12, h: 0.15, label: 'cat' },
]
