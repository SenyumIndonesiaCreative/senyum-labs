import { statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { House } from '~/data/rows'
import { disciplines } from '~/data/disciplines'
import { wholeAddress } from '~/lib/address'
import { firstWords } from '~/lib/meta'
import { nameOf, plansFor } from '../scripts/cards'

const file = (fileId: string) => ({ provider: 'google-drive', fileId, originalUrl: '', type: 'photo' as const })
const post = (id: string, more = {}) => ({
  id,
  author: 'ayu',
  disciplines: ['photography'],
  status: 'published' as const,
  media: [file(id)] as House['posts'][number]['media'],
  caption: '',
  lang: 'en' as const,
  gear: [],
  software: [],
  ...more,
})
const house = (posts = [post('pasar', { client: 'Pasar Kita' })], verified = false): House => ({
  at: '',
  disciplines: [...disciplines],
  people: [
    {
      username: 'ayu',
      name: 'Ayu Lestari',
      intro: '',
      introLang: 'id',
      disciplines: [{ id: 'photography', verified }],
      batch: 7,
      portrait: { photo: 'portraits/a/photo.webp', relief: 'portraits/a/relief.webp' },
    },
  ],
  posts,
  stills: { film: 'stills/film.jpg' },
})

describe('the card behind a shared link', () => {
  it('exists for every person and every published post', () => {
    const plans = plansFor(house([post('pasar'), post('film'), post('later', { status: 'draft' })]))
    expect([...plans.keys()]).toEqual(['ayu', 'ayu/pasar', 'ayu/film'])
    expect(plans.get('ayu/film')).toMatchObject({ still: 'stills/film.jpg' })
  })

  it('says who and what, and nothing that ranks people', () => {
    const before = plansFor(house())
    expect(before.get('ayu')).toEqual({
      name: 'Ayu Lestari',
      line: 'Photography',
      face: { photo: 'portraits/a/photo.webp', relief: 'portraits/a/relief.webp' },
    })
    expect(before.get('ayu/pasar')).toMatchObject({ name: 'Ayu Lestari', line: 'Photography', client: 'Pasar Kita' })
    // Neither a checkmark nor another post changes it.
    const after = plansFor(house([post('pasar'), post('film')], true))
    expect(after.get('ayu')).toEqual(before.get('ayu'))
  })

  it('gets a new name only when it changes', () => {
    const one = plansFor(house()).get('ayu/pasar')!
    expect(nameOf(one)).toBe(nameOf({ ...one }))
    expect(nameOf(one)).not.toBe(nameOf({ ...one, client: 'Pasar Kami' }))
    expect(nameOf(one)).not.toBe(nameOf({ ...one, file: file('another') }))
  })

  it('shows the moment that the author of a video chose, and changes with it', () => {
    const film = (moment: number) => {
      const it = house([post('film', { media: [{ ...file('film'), type: 'video', moment }] })])
      return plansFor({ ...it, stills: { ...it.stills, 'film.1000': 'stills/film.1000.jpg' } }).get('ayu/film')!
    }
    expect(film(1000).still).toBe('stills/film.1000.jpg')
    // Until that picture is there, another one from the video.
    expect(film(2000).still).toBe('stills/film.jpg')
    expect(nameOf(film(1000))).not.toBe(nameOf(film(2000)))
  })

  it('has lines when there is no picture, such as for a sound', () => {
    const plans = plansFor(house([post('sound', { media: [{ ...file('sound'), plain: true }] })]))
    expect(plans.get('ayu/sound')).not.toHaveProperty('file')
  })

  it('is light enough for WhatsApp on every other page', () => {
    expect(statSync('public/og.jpg').size).toBeLessThan(600_000)
  })
})

describe('what a shared link says', () => {
  it('ends in a slash, as GitHub Pages wants it', () => {
    const root = wholeAddress('/')
    expect(root).toMatch(/[^/]\/$/)
    expect(wholeAddress('/people/ayu')).toBe(`${root}people/ayu/`)
    expect(wholeAddress('people/ayu/')).toBe(`${root}people/ayu/`)
  })
  it('shortens a long story between two words', () => {
    expect(firstWords('One\n\nline.')).toBe('One line.')
    const short = firstWords('kata '.repeat(100))
    expect(short).toMatch(/kata…$/)
    expect(short.length).toBeLessThanOrEqual(161)
  })
})
