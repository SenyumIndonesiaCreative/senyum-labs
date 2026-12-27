// Makes the picture that a chat such as WhatsApp shows with a link: one for every
// person and every post, all with the same layout. The page in scripts/card draws
// it with the site's own lines, in Chrome, and this keeps it with the site.
//
// It never stops the build. Without a card, a link shows the yellow one of the whole site.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium, type Page } from 'playwright-core'
import { createServer } from 'vite'
import { onFrame } from '../app/data/on-frame.ts'
import type { House } from '../app/data/rows.ts'
import { en } from '../app/i18n/en.ts'
import { drive } from '../app/lib/media/drive.ts'
import { stillOf } from '../app/lib/media/still.ts'
import type { MediaRef } from '../app/lib/media/types.ts'
import type { Card } from './card/card.tsx'
import { kept } from './stills.ts'

const shelf = 'cards'
/** Change this when the card looks different, so that every card is made again under a new name. */
const LOOK = 1
/** People wait for their work to go online, so what isn't made by then is left for the next build. */
const ENOUGH = 4 * 60_000

/** A card, and what its picture is made from. */
export interface Plan extends Card {
  file?: MediaRef
  still?: string
}

const why = (e: unknown) => (e instanceof Error ? (e.message.split('\n')[0] ?? '') : String(e))

/** What is on each card, by address: "ayu" for a person, "ayu/pasar-pagi" for a post. */
export function plansFor({ disciplines, people, posts, stills }: House): Map<string, Plan> {
  const name = (id: string) => disciplines.find((d) => d.id === id)?.name.en ?? id
  // No checkmarks: a card stays in a chat for good, and a checkmark can be taken back.
  const inWords = (all: { id: string; verified: boolean }[], published: House['posts']) => {
    const { first, more } = onFrame(all, published)
    return first.map((d) => name(d.id).replaceAll(' ', '\u00a0')).join(', ') + (more ? ` ${en.people.more(more)}` : '')
  }
  const plans = new Map<string, Plan>()
  for (const person of people) {
    const own = posts.filter((p) => p.author === person.username && p.status === 'published')
    plans.set(person.username, {
      name: person.name,
      line: inWords(person.disciplines, own),
      face: person.portrait,
    })
    for (const post of own) {
      const what = inWords(post.disciplines.map((id) => ({ id, verified: false })), [])
      // A photo in front of a video is its cover, so the first file always has the right picture.
      const [file] = post.media
      const still = stills[stillOf(file)] ?? stills[file.fileId]
      plans.set(`${person.username}/${post.id}`, {
        name: person.name,
        line: what,
        ...(post.client && { client: post.client }),
        ...((still || !file.plain) && { file }),
        ...(still && { still }),
      })
    }
  }
  return plans
}

/** The same card always has the same name, and a card that changes gets a new one: chats remember a picture by its address. */
export const nameOf = ({ file, ...plan }: Plan) =>
  createHash('sha256').update(JSON.stringify([LOOK, plan, file?.fileId])).digest('hex').slice(0, 12)

/** The picture of a post, handed to the page as it is. */
async function pictureOf({ file, still }: Plan): Promise<string | undefined> {
  if (still) return `data:image/jpeg;base64,${await readFile(`public/${still}`, 'base64')}`
  if (!file) return undefined
  let last = 'nobody answered'
  for (const url of drive.imageUrls(file, 1200)) {
    try {
      const answer = await fetch(url, { signal: AbortSignal.timeout(20_000) })
      const kind = answer.headers.get('content-type') ?? ''
      if (answer.ok && kind.startsWith('image/')) {
        return `data:${kind};base64,${Buffer.from(await answer.arrayBuffer()).toString('base64')}`
      }
      last = `${answer.status} ${kind}`
    } catch (e) {
      last = why(e)
    }
  }
  throw new Error(`Google gave no picture: ${last}`)
}

/** Opens the page that draws cards. */
async function studio() {
  const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))
  const server = await createServer({
    configFile: false,
    root: here('card'),
    publicDir: here('../public'),
    cacheDir: here('../node_modules/.vite-cards'),
    resolve: { tsconfigPaths: true, alias: { '~': here('../app') } },
    server: { host: '127.0.0.1', port: 5199, hmr: false, watch: null, fs: { allow: [here('..')] } },
    logLevel: 'error',
  })
  try {
    await server.listen()
    const browser = await chromium.launch({
      ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
      // The machines that build the site have no graphics card.
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    })
    const close = async () => {
      await browser.close()
      await server.close()
    }
    try {
      const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
      page.setDefaultTimeout(30_000)
      await page.goto(server.resolvedUrls!.local[0]!)
      await page.waitForFunction(() => 'hang' in window)
      return { page, close }
    } catch (e) {
      await close()
      throw e
    }
  } catch (e) {
    await server.close()
    throw e
  }
}

async function make(page: Page, plan: Plan): Promise<Uint8Array> {
  const { name, line, client, face } = plan
  const picture = await pictureOf(plan)
  await page.evaluate((card) => window.hang(card), { name, line, client, face, picture } satisfies Card)
  return page.screenshot({ type: 'jpeg', quality: 84 })
}

/** The path of each card within the site, by address. */
export async function cardsFor(house: House): Promise<Record<string, string>> {
  const found: Record<string, string> = {}
  const until = Date.now() + ENOUGH
  try {
    await mkdir(`public/${shelf}`, { recursive: true })
    const plans = plansFor(house)
    const missing: [string, Plan, string][] = []
    const waiting = [...plans]
    const look = async (): Promise<void> => {
      const next = waiting.shift()
      if (!next) return
      const [address, plan] = next
      const path = `${shelf}/${nameOf(plan)}.jpg`
      const old = await kept(path).catch(() => undefined)
      if (old) {
        await writeFile(`public/${path}`, old)
        found[address] = path
      } else missing.push([address, plan, path])
      return look()
    }
    await Promise.all(Array.from({ length: 8 }, look))
    const already = plans.size - missing.length
    if (missing.length) {
      const { page, close } = await studio()
      try {
        for (const [address, plan, path] of missing) {
          if (Date.now() > until) {
            console.log('The other cards are left for the next build.')
            break
          }
          try {
            await writeFile(`public/${path}`, await make(page, plan))
            found[address] = path
          } catch (e) {
            console.log(`No card for ${address}: ${why(e)}`)
          }
        }
      } finally {
        await close()
      }
    }
    console.log(`Cards for shared links: ${already} kept, ${Object.keys(found).length - already} new, of ${plans.size}.`)
  } catch (e) {
    console.log(`No new cards for shared links: ${why(e)}`)
  }
  // Until a post has its own, its link shows who made it.
  for (const { author, id } of house.posts) {
    const theirs = found[author]
    if (theirs) found[`${author}/${id}`] ??= theirs
  }
  return found
}
