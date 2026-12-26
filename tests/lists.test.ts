import { afterEach, describe, expect, it } from 'vitest'
import { disciplineName, disciplines, learn, onOffer, shortName } from '~/data/disciplines'
import { disciplineFrom, type DisciplineRow } from '~/data/rows'
import { mostUsed, willChange } from '~/house/lists'

const built = disciplines
afterEach(() => learn(built))

const row = (change: Partial<DisciplineRow>): DisciplineRow => ({
  id: 'sound',
  name_en: 'Sound',
  name_id: 'Suara',
  short_en: null,
  short_id: null,
  offered: true,
  place: 1,
  created_at: '',
  ...change,
})

describe('the list of disciplines', () => {
  it('comes from the database', () => {
    learn([disciplineFrom(row({ name_en: 'Audio', short_id: 'Bunyi' }))])
    expect(disciplineName('sound', 'en')).toBe('Audio')
    expect(shortName('sound', 'id')).toBe('Bunyi')
    // Without a short name in this language, the whole name.
    expect(shortName('sound', 'en')).toBe('Audio')
  })
  it('keeps naming what is not offered any more, but only offers it to whoever has it', () => {
    learn([row({}), row({ id: 'fax', name_en: 'Fax', offered: false })].map(disciplineFrom))
    expect(disciplineName('fax', 'en')).toBe('Fax')
    expect(onOffer().map((d) => d.id)).toEqual(['sound'])
    expect(onOffer(['fax']).map((d) => d.id)).toEqual(['sound', 'fax'])
  })
})

describe('joining spellings', () => {
  const old = { name: 'sony a7 iv', suggested: true, posts: ['a', 'b'] }
  const good = { name: 'Sony A7IV', suggested: true, posts: ['b', 'c', 'd'] }
  it('says how many posts change, each only once', () => {
    expect(willChange([old, good], 'Sony A7IV')).toBe(2)
    expect(willChange([old, good], 'Sony α7 IV')).toBe(4)
    expect(willChange([good], 'Sony A7IV')).toBe(0)
  })
  it('starts from the spelling that most posts have', () => {
    expect(mostUsed([old, good])?.name).toBe('Sony A7IV')
    expect(mostUsed([])).toBeUndefined()
  })
})
