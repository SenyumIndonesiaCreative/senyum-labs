import type { Config } from '@react-router/dev/config'
import { people } from './app/data/people'
import { posts } from './app/data/posts'
import { basePath } from './site.config.ts'

export default {
  // GitHub Pages has no server: every public page is built ahead of time.
  ssr: false,
  basename: basePath,
  prerender: [
    '/',
    '/people',
    ...people.map((p) => `/people/${p.username}`),
    ...posts.filter((p) => p.status === 'published').map((p) => `/people/${p.author}/${p.id}`),
    '/join',
    '/door',
    '/drive-test',
  ],
} satisfies Config
