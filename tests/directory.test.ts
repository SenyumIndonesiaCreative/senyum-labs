import { describe, expect, it } from 'vitest'
import { disciplines, onFrame } from '~/data/disciplines'
import { people } from '~/data/people'
import { batchesOf, emptyFilter, filterPeople, readFilter, writeFilter } from '~/lib/directory'
import { shuffle } from '~/lib/order'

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
  it('names a few disciplines and counts the rest, so the face stays in sight', () => {
    const none = () => false
    expect(onFrame([1, 2, 3, 4], none)).toEqual({ first: [1, 2, 3, 4], more: 0 })
    expect(onFrame([1, 2, 3, 4, 5, 6, 7, 8], none)).toEqual({ first: [1, 2, 3], more: 5 })
  })

  it('names the ones with a checkmark first, and keeps the rest in their own order', () => {
    const checked = (...list: number[]) => (n: number) => list.includes(n)
    expect(onFrame([1, 2, 3, 4], checked(3))).toEqual({ first: [3, 1, 2, 4], more: 0 })
    expect(onFrame([1, 2, 3, 4, 5, 6, 7], checked(2, 7))).toEqual({ first: [2, 7, 1], more: 4 })
    expect(onFrame([1, 2, 3, 4, 5, 6], checked(2, 3, 5, 6))).toEqual({ first: [2, 3, 5], more: 3 })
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
