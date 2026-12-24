// Turns React Router's output into what GitHub Pages expects:
// - files at the top level (Pages adds /senyum-labs/ itself)
// - 404.html, so addresses that were not built ahead still open the app
// - .nojekyll, so files starting with an underscore are served
import { cp, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const out = 'build/client'
const base = (process.env.BASE_PATH ?? '/senyum-labs/').replace(/^\/|\/$/g, '')
const exists = (p) => stat(p).then(() => true, () => false)

const nested = base ? join(out, base) : ''

// React Router names the fallback differently when the site has a base path.
const fallback = join(out, nested ? 'index.html' : '__spa-fallback.html')
if (!(await exists(fallback)) || (nested && !(await exists(join(nested, 'index.html'))))) {
  throw new Error('Unexpected build output: home page or fallback page is missing')
}
await rename(fallback, join(out, '404.html'))
if (nested) {
  await cp(nested, out, { recursive: true })
  await rm(nested, { recursive: true })
}
await writeFile(join(out, '.nojekyll'), '')
console.log('Ready for GitHub Pages:', (await readdir(out)).join(', '))
