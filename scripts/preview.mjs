// Serves the built site the way GitHub Pages does, including 404.html.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'

const root = 'build/client'
const base = process.env.BASE_PATH ?? '/senyum-labs/'
const port = Number(process.env.PORT ?? 4173)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
}
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  const path = decodeURIComponent(url.pathname)
  if (!path.startsWith(base)) return res.writeHead(302, { location: base }).end()
  let file = join(root, normalize('/' + path.slice(base.length)))
  const info = await stat(file).catch(() => null)
  if (info?.isDirectory()) {
    if (!path.endsWith('/')) return res.writeHead(301, { location: path + '/' + url.search }).end()
    file = join(file, 'index.html')
  }
  try {
    const body = await readFile(file)
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(body)
  } catch {
    res.writeHead(404, { 'content-type': types['.html'] }).end(await readFile(join(root, '404.html')))
  }
}).listen(port, () => console.log(`http://localhost:${port}${base}`))
