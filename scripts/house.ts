// Brings the real people and their work from the database into the site, before
// it is built. It asks as a visitor, so it can't see anything that visitors may
// not see. While the house is closed, or with HOUSE=samples, the sample people stay.
// When anything goes wrong it stops the build, and the site stays as it was.
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { batchFrom, disciplineFrom, postFrom, WHOLE_POST, type DisciplineRow, type House, type PostRow, type ProfileRow } from '../app/data/rows.ts'
import type { Lang } from '../app/data/types.ts'
import { PROJECT, PUBLIC_KEY } from '../app/house/address.ts'
import { cardsFor } from './cards.ts'
import { measure, stillsFor } from './stills.ts'

const project = process.env.VITE_SUPABASE_URL ?? PROJECT
const key = process.env.VITE_SUPABASE_KEY ?? PUBLIC_KEY
const file = 'app/data/house.json'
const shelf = 'portraits'

async function ask(path: string): Promise<Response> {
  for (let tries = 1; ; tries++) {
    const answer = await fetch(project + path, { headers: { apikey: key }, signal: AbortSignal.timeout(30_000) }).catch(
      (e: unknown) => e as Error,
    )
    if (answer instanceof Response && answer.ok) return answer
    const why = answer instanceof Response ? `${answer.status} ${await answer.text()}` : answer.message
    if (tries === 4) throw new Error(`The database didn't answer ${path}: ${why}`)
    await new Promise((done) => setTimeout(done, tries * 3000))
  }
}

/** Every row, a thousand at a time, because that is the most the database gives at once. */
async function all<T>(question: string): Promise<T[]> {
  const rows: T[] = []
  for (;;) {
    const page = (await (await ask(`/rest/v1/${question}&limit=1000&offset=${rows.length}`)).json()) as T[]
    rows.push(...page)
    if (page.length < 1000) return rows
  }
}

/** Keeps a picture with the site, and answers where. */
async function keep(person: ProfileRow, part: 'photo' | 'relief'): Promise<string> {
  const answer = await ask(`/storage/v1/object/${shelf}/${person.id}/${person.portrait}/${part}`)
  const picture = new Uint8Array(await answer.arrayBuffer())
  const kind = String.fromCharCode(...picture.subarray(0, 4)) === 'RIFF' ? 'webp' : 'jpg'
  const path = `${shelf}/${person.portrait}/${part}.${kind}`
  await writeFile(`public/${path}`, picture)
  return path
}

await rm(file, { force: true })
for (const old of [shelf, 'stills', 'cards']) await rm(`public/${old}`, { recursive: true, force: true })

const settings = process.env.HOUSE === 'samples' ? undefined : await ask('/rest/v1/settings?select=people_open')
const [setting] = settings ? ((await settings.json()) as { people_open: boolean }[]) : []
if (!setting?.people_open) {
  console.log('The house is closed. Visitors meet the sample people.')
} else {
  // The database's own time, from before anything was read. Whatever changed later is not in this build.
  const at = new Date(settings!.headers.get('date') ?? Date.now()).toISOString()
  const profiles = await all<ProfileRow>('profiles?select=*&status=eq.approved&order=id')
  const rows = await all<PostRow>(`posts?select=${encodeURIComponent(WHOLE_POST)}&order=author,place,created_at.desc,id`)

  const disciplines = (await all<DisciplineRow>('disciplines?select=*&order=place,id')).map(disciplineFrom)
  const given = await all<{ person: string; discipline: string }>('checkmarks?select=*&order=person,discipline')
  const checked = new Set(given.map((c) => `${c.person} ${c.discipline}`))

  const names = new Map(profiles.map((p) => [p.id, p.username!]))
  const posts = rows.flatMap((row) => {
    const author = names.get(row.author)
    return (author && postFrom(row, author)) || []
  })
  const people: House['people'] = []
  for (const p of profiles) {
    await mkdir(`public/${shelf}/${p.portrait}`, { recursive: true })
    const [photo, relief] = await Promise.all([keep(p, 'photo'), keep(p, 'relief')])
    people.push({
      username: p.username!,
      name: p.name!,
      intro: p.intro!,
      introLang: p.intro_lang as Lang,
      disciplines: p.disciplines.map((id) => ({ id, verified: checked.has(`${p.id} ${id}`) })),
      batch: batchFrom(p.batch!),
      portrait: { photo, relief },
    })
  }
  if (!people.length) throw new Error('The house is open, but nobody is in it.')
  const files = posts.flatMap((p) => p.media)
  await measure(files)
  const stills = await stillsFor(files)
  const house: House = { at, disciplines, people, posts, stills }
  house.cards = await cardsFor(house)
  await writeFile(file, JSON.stringify(house))
  console.log(`Real people: ${people.length}. Posts: ${posts.length}. As of ${at}.`)
}
