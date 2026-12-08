import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import type { UserConfig } from 'vite'
import react from '@vitejs/plugin-react'

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url))

/**
 * Vite settings shared by both hosts. The library comes from the repository's
 * dist/ (run `npm run build` first), exactly as an app gets it from
 * node_modules. React comes from the repository root, deduplicated so there is
 * exactly one copy; everything else the library needs is bundled in dist/.
 */
export function hostConfig(port: number): UserConfig {
  return {
    resolve: {
      alias: {
        '@frigate-nvr/image-annotator': resolve(repoRoot, 'dist/index.js'),
      },
      dedupe: ['react', 'react-dom'],
    },
    server: {
      port,
      strictPort: true,
      fs: { allow: [repoRoot] },
    },
    preview: {
      port,
      strictPort: true,
    },
    build: {
      // keep host builds out of the way of each other and of the library
      emptyOutDir: true,
    },
    plugins: [react()],
  }
}
