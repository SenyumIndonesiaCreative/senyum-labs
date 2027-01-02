import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { disciplines } from '~/data/disciplines'
import { onFrame } from '~/data/on-frame'
import { people } from '~/data/people'
import { batchesOf, emptyFilter, filterPeople, readFilter, writeFilter } from '~/lib/directory'
import { doorOrder, shuffle } from '~/lib/order'

const names = (list: { username: string }[]) => list.map((p) => p.username)

describe('equal visibility', () => {
  it('keeps everyone, and keeps one order per visit', () => {
    const a = shuffle(people, 42)
    expect(names(a).sort()).toEqual(names(people).sort())
    expect(shuffle(people, 42)).toEqual(a)
  })

  it('gives everyone a fair chance at the first place', () => {
    const runs = 72_000
    const first = new Map<string, number>()
    for (let seed = 0; seed < runs; seed++) {
      const u = shuffle(people, seed)[0]!.username
      first.set(u, (first.get(u) ?? 0) + 1)
    }
    const fair = runs / people.length
    for (const p of people) {
      expect(first.get(p.username)).toBeGreaterThan(fair * 0.9)
      expect(first.get(p.username)).toBeLessThan(fair * 1.1)
    }
  })

  it('has no field that could rank people', () => {
    const allowed = ['username', 'name', 'intro', 'introLang', 'disciplines', 'batch']
    for (const p of people) expect(allowed).toEqual(expect.arrayContaining(Object.keys(p)))
  })

  it('never lets the batch decide the order', () => {
    const mixed = people.map((p, i) => ({ ...p, batch: i % 2 ? i : ('home' as const) }))
    expect(names(shuffle(mixed, 42))).toEqual(names(shuffle(people, 42)))
    const video = { ...emptyFilter, discipline: 'video' }
    expect(names(filterPeople(mixed, video))).toEqual(names(filterPeople(people, video)))
    for (const batch of batchesOf(people).map(String)) {
      const order = shuffle(people, 7)
      const shown = filterPeople(order, { ...emptyFilter, batch })
      expect(shown.length).toBeGreaterThan(0)
      expect(shown).toEqual(order.filter((p) => String(p.batch) === batch))
    }
  })

  it('gives everyone a similar amount of text', () => {
    for (const p of people) {
      expect(p.intro.length).toBeGreaterThanOrEqual(48)
      expect(p.intro.length).toBeLessThanOrEqual(76)
    }
  })
})

describe('a frame', () => {
  /** Disciplines by letter, with a star for a checkmark, and what each post is. Ends with how many more there are. */
  const shown = (does: string, posts: string[] = []) => {
    const { first, more } = onFrame(
      does.split(' ').map((d) => ({ id: d[0]!, verified: d.endsWith('*') })),
      posts.map((p) => ({ disciplines: p.split(' ') })),
    )
    return [...first.map((d) => d.id), more]
  }
  it('names a few disciplines and counts the rest, so the face stays in sight', () => {
    expect(shown('a b c d')).toEqual(['a', 'b', 'c', 'd', 0])
    expect(shown('a b c d e f g h')).toEqual(['a', 'b', 'c', 5])
  })

  it('names the ones with a checkmark first, then the ones with the most posts', () => {
    expect(shown('a b c* d')).toEqual(['c', 'a', 'b', 'd', 0])
    expect(shown('a b c d e f', ['e', 'd e', 'd e', 'b'])).toEqual(['e', 'd', 'b', 3])
    // A checkmark counts for more than any number of posts, and posts decide among the checkmarks.
    expect(shown('a* b c* d e', ['c', 'b', 'b', 'b'])).toEqual(['c', 'a', 'b', 2])
    expect(shown('a* b* c* d* e*', ['e', 'd', 'd'])).toEqual(['d', 'e', 'a', 2])
  })

  it('never decides who comes first', () => {
    const order = readFileSync('app/lib/order.ts', 'utf8') + readFileSync('app/lib/use-visit-order.ts', 'utf8')
    expect(order).not.toMatch(/verified|disciplines|posts/i)
  })
})

describe('filters', () => {
  it('narrow the list without reordering it', () => {
    const order = shuffle(people, 7)
    const result = filterPeople(order, { ...emptyFilter, discipline: 'video' })
    expect(result.length).toBeGreaterThan(1)
    expect(result).toEqual(order.filter((p) => result.includes(p)))
  })

  it('search ignores case, accents and word order', () => {
    expect(names(filterPeople(people, { ...emptyFilter, query: '  PRAMESWARI  aly' }))).toEqual(['alya-prameswari'])
    expect(names(filterPeople(people, { ...emptyFilter, query: 'mádé' }))).toEqual(['made-suarjana'])
  })

  it('verified applies to the chosen discipline, not to any discipline', () => {
    const verifiedVideo = names(filterPeople(people, { ...emptyFilter, discipline: 'video', verifiedOnly: true }))
    expect(verifiedVideo).toContain('eka-lestari')
    // Verified in photography only, so must not count as verified in video.
    expect(verifiedVideo).not.toContain('made-suarjana')
  })

  it('offer each batch once, in the order they joined, with the two names last', () => {
    const batches = batchesOf(people)
    expect(new Set(batches).size).toBe(batches.length)
    expect(batches.slice(-2)).toEqual(['home', 'friend'])
    expect(batchesOf([...people].reverse())).toEqual(batches)
    const numbers = batches.slice(0, -2).map(Number)
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b))
  })

  it('survive a round trip through the address bar', () => {
    const f = { query: 'a b', discipline: 'video', batch: '7', verifiedOnly: true }
    expect(readFilter(writeFilter(f))).toEqual(f)
    expect(readFilter(writeFilter({ ...f, batch: 'home' })).batch).toBe('home')
    expect(readFilter(writeFilter({ ...f, batch: 'friend' })).batch).toBe('friend')
    expect(readFilter(new URLSearchParams('b=nobody'))).toEqual(emptyFilter)
    expect(writeFilter(emptyFilter).toString()).toBe('')
  })
})

describe('sample data', () => {
  it('uses unique, address-safe usernames and known disciplines', () => {
    expect(new Set(names(people)).size).toBe(people.length)
    for (const p of people) {
      expect(p.username).toMatch(/^[a-z0-9-]+$/)
      for (const d of p.disciplines) expect(disciplines.map((x) => x.id)).toContain(d.id)
    }
  })
})

describe('the list on the door', () => {
  it('has people without an approved page on top, and both parts from A to Z', () => {
    const house = [
      { name: 'Wisnu', status: 'approved' },
      { name: null, status: 'draft' },
      { name: 'david', status: 'approved' },
      { name: 'Fauzy', status: 'draft' },
      { name: 'Ardinar', status: 'approved' },
      { name: 'Citra', status: 'offline' },
      { name: 'aqila', status: 'draft' },
      { name: 'Bima', status: 'waiting' },
      { name: 'Eka', status: 'returned' },
    ]
    const before = [...house]
    expect(doorOrder(house).map((p) => p.name)).toEqual([
      'aqila', 'Bima', 'Eka', 'Fauzy', null, 'Ardinar', 'Citra', 'david', 'Wisnu',
    ])
    expect(house).toEqual(before)
  })
})
