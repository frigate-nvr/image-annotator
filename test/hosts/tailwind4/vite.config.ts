import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

import { hostConfig } from '../shared/vite.shared'

const config = hostConfig(5302)

export default defineConfig({
  ...config,
  // An inline (empty) PostCSS config stops Vite from searching parent
  // directories, where it would find this repository's own Tailwind 3 PostCSS
  // config. A real Tailwind 4 app has no PostCSS config at all.
  css: { postcss: { plugins: [] } },
  plugins: [...(config.plugins ?? []), tailwindcss()],
})
