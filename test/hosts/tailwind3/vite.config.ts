import { defineConfig } from 'vite'

import { hostConfig } from '../shared/vite.shared'

// PostCSS (tailwindcss, autoprefixer) is configured in postcss.config.js.
export default defineConfig(hostConfig(5301))
