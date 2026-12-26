import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { disciplines } from '~/data/disciplines'
import { isAddress, toAddress } from '~/house/use-page'
import { fit, frameFor } from '~/portrait'
import { distance, onePerson } from '~/portrait/make'

const sql = readdirSync('supabase/migrations')
  .map((f) => readFileSync(`supabase/migrations/${f}`, 'utf8'))
  .join('\n')

describe('the site and the database', () => {
  it('know the same disciplines', () => {
    const list = sql.match(/insert into public\.disciplines[^;]+;/g)!.join('\n')
    const byId = (a: { id?: string }, b: { id?: string }) => a.id!.localeCompare(b.id!)
    const known = [...list.matchAll(/\('([^']+)', '([^']+)', '([^']+)'\)/g)].map(([, id, en, local]) => ({
      id,
      name: { id: local, en },
    }))
    const renamed = /update public\.disciplines set name_en = '([^']+)', name_id = '([^']+)' where id = '([^']+)';/g
    for (const [, en, local, id] of sql.matchAll(renamed)) known.find((d) => d.id === id)!.name = { id: local, en }
    expect(known.sort(byId)).toEqual(disciplines.map(({ id, name }) => ({ id, name })).sort(byId))
  })

  it('offer them in the same order, with the same short names', () => {
    const rows = sql.match(/set place = v\.place[^;]+;/)![0]
    const word = (quoted: string) => (quoted === 'null' ? undefined : quoted.slice(1, -1))
    const known = [...rows.matchAll(/\('([^']+)', (\d+), ('[^']+'|null), ('[^']+'|null)\)/g)]
      .sort((a, b) => Number(a[2]) - Number(b[2]))
      .map(([, id, , en, local]) => ({ id, en: word(en!), local: word(local!) }))
    expect(known).toEqual(disciplines.map(({ id, short }) => ({ id, en: short?.en, local: short?.id })))
  })

  it('has no column that could rank or label people', () => {
    const profiles = sql.match(/create table public\.profiles[^;]+;/)![0]
    const columns = [...profiles.matchAll(/^  ([a-z_]+) (?:uuid|text|text\[\]|timestamptz)\b/gm)].map((m) => m[1])
    expect(columns).toEqual([
      'id',
      'username',
      'name',
      'intro',
      'intro_lang',
      'disciplines',
      'portrait',
      'batch',
      'status',
      'updated_at',
    ])
  })
})

describe('a page address', () => {
  it('is made from a name', () => {
    expect(toAddress('Dewi  Ayu Lestari')).toBe('dewi-ayu-lestari')
    expect(toAddress('  Zoë O’Neil')).toBe('zoe-o-neil')
    expect(toAddress('x'.repeat(50))).toHaveLength(30)
  })
  it('follows the rules of the database', () => {
    for (const good of ['ayu', 'batch-7', 'a1b']) expect(isAddress(good)).toBe(true)
    for (const bad of ['', 'ab', '-ayu', 'ayu-', 'a--b', 'Ayu', 'ayu putri']) expect(isAddress(bad)).toBe(false)
  })
})

describe('framing a photo', () => {
  const size = { width: 1000, height: 1400 }
  it('puts the eyes at the same place for everyone', () => {
    const { x, y, side } = frameFor([[0.45, 0.4], [0.55, 0.4]], size)
    expect(side).toBeCloseTo(500)
    expect((500 - x) / side).toBeCloseTo(0.5)
    expect((560 - y) / side).toBeCloseTo(0.4)
  })
  it('never leaves the photo at the sides or below', () => {
    const f = fit({ x: 900, y: 1300, side: 600 }, size)
    expect(f.x + f.side).toBeLessThanOrEqual(1000)
    expect(f.y + f.side).toBeLessThanOrEqual(1400)
    expect(fit({ x: -50, y: 0, side: 5000 }, size).side).toBe(1000)
  })
})

describe('cutting someone out', () => {
  const draw = (rows: string[]) => Uint8Array.from(rows.join(''), (c) => (c === '#' ? 1 : 0))
  it('keeps the largest shape only', () => {
    const mask = draw(['#.....', '...##.', '...##.', '...##.', '......', '#.....'])
    const kept = onePerson(mask, 6)
    expect(kept[0]).toBeFalsy()
    expect(kept[30]).toBeFalsy()
    expect(kept[2 * 6 + 3]).toBeTruthy()
  })
  it('measures how far a point is from the edge', () => {
    const mask = draw(['.......', '.#####.', '.#####.', '.#####.', '.#####.', '.#####.', '.......'])
    const far = distance(mask, 7, 7)
    expect(far[3 * 7 + 3]!).toBeGreaterThan(far[1 * 7 + 1]!)
  })
})
