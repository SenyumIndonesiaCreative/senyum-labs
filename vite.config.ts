import { reactRouter } from '@react-router/dev/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { basePath, siteOrigin } from './site.config.ts'

export default defineConfig({
  base: basePath,
  define: { __SITE_ORIGIN__: JSON.stringify(siteOrigin) },
  plugins: [tailwindcss(), !process.env.VITEST && reactRouter()],
  resolve: { tsconfigPaths: true },
})
