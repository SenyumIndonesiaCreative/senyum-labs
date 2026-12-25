// Turns React Router's output into what GitHub Pages expects:
// - files at the top level (Pages adds /senyum-labs/ itself)
// - 404.html, so addresses that were not built ahead still open the app
// - .nojekyll, so files starting with an underscore are served
// - built.json, which tells people whether their newest change is online yet
import { cp, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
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

// The page's first script starts the greeting's own file by name. Both builds have to agree on that name.
const greeting = (await readFile(join(out, 'index.html'), 'utf8')).match(/assets\/greeting[^'"]+\.js/)?.[0]
if (!greeting || !(await exists(join(out, greeting)))) throw new Error('The greeting is missing from the build')

const house = await readFile('app/data/house.json', 'utf8').then(JSON.parse, () => null)
await writeFile(join(out, 'built.json'), JSON.stringify({ at: house?.at ?? new Date().toISOString() }))
// Nobody asks for the sample pictures once real people are here.
if (house) await rm(join(out, 'samples'), { recursive: true })
console.log('Ready for GitHub Pages:', (await readdir(out)).join(', '))
