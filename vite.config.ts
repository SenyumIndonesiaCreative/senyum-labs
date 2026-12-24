import { reactRouter } from '@react-router/dev/vite'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { basePath, siteOrigin } from './site.config.ts'

// scripts/house.ts leaves the real people here once the house is open. Tests always use the samples.
const isOpen = !process.env.VITEST && existsSync('app/data/house.json')

export default defineConfig({
  base: basePath,
  define: { __SITE_ORIGIN__: JSON.stringify(siteOrigin) },
  plugins: [tailwindcss(), !process.env.VITEST && reactRouter()],
  resolve: {
    tsconfigPaths: true,
    alias: isOpen
      ? { '~/data/source': fileURLToPath(new URL('app/data/source-real.ts', import.meta.url)) }
      : {},
  },
})
