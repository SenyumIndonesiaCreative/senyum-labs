import { existsSync, readFileSync } from 'node:fs'
import type { Config } from '@react-router/dev/config'
import type { House } from './app/data/rows'
import * as samples from './app/data/source'
import { inLanguage, publicPages } from './app/lib/ways'
import { basePath } from './site.config.ts'

// The same choice as in vite.config.ts.
const real = 'app/data/house.json'
const { people, posts } = existsSync(real) ? (JSON.parse(readFileSync(real, 'utf8')) as House) : samples

export default {
  // GitHub Pages has no server: every public page is built ahead of time.
  ssr: false,
  basename: basePath,
  prerender: [
    ...publicPages({ people, posts }).flatMap((page) => [page, inLanguage(page, 'id')]),
    '/join',
    '/door',
    '/drive-test',
  ],
} satisfies Config
