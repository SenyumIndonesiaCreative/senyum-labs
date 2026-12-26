import { describe, expect, it } from 'vitest'
import { disciplines } from '~/data/disciplines'
import { people } from '~/data/people'
import { posts } from '~/data/posts'
import type { Post } from '~/data/types'
import { sample } from '~/lib/media'
import { inRows, portfolioTabs, publishedPosts, rowsFor } from '~/lib/portfolio'

const post = (id: string, disciplines: string | string[], status: Post['status'] = 'published'): Post => ({
  id,
  author: 'alya-prameswari',
  disciplines: [disciplines].flat(),
  status,
  media: [sample(id)],
  caption: 'A story.',
  lang: 'en',
  gear: [],
  software: [],
  smiles: 0,
})
const tabs = (list: Post[]) => portfolioTabs(publishedPosts('alya-prameswari', list))

describe('portfolio tabs', () => {
  it('appear when the first post in a discipline is published, and go with the last one', () => {
    const one = [post('a', 'photography')]
    const two = [...one, post('b', 'video')]
    expect(tabs(one)).toEqual(['photography'])
    expect(tabs(two)).toEqual(['photography', 'video'])
    expect(tabs(two.filter((p) => p.id !== 'b'))).toEqual(['photography'])
    expect(tabs([])).toEqual([])
  })

  it('count a post that is several things for each of them', () => {
    const list = [post('a', ['photography', 'aerial', 'photo-editing']), post('b', ['video', 'aerial'])]
    expect(tabs(list)).toEqual(['photography', 'aerial', 'photo-editing', 'video'])
    expect(tabs(list.slice(1))).toEqual(['video', 'aerial'])
  })

  it('ignore drafts', () => {
    expect(tabs([post('a', 'photography'), post('b', 'video', 'draft')])).toEqual(['photography'])
  })

  it('ignore other people', () => {
    expect(tabs([{ ...post('a', 'video'), author: 'raka-mahendra' }])).toEqual([])
  })

  it('come from published work only, never from what the profile says', () => {
    for (const p of people) {
      const mine = publishedPosts(p.username)
      for (const tab of portfolioTabs(mine)) expect(mine.some((x) => x.disciplines.includes(tab))).toBe(true)
    }
  })
})

describe('published posts', () => {
  it('are found the same way with and without the shelf', () => {
    for (const p of people) expect(publishedPosts(p.username)).toEqual(publishedPosts(p.username, [...posts]))
    expect(publishedPosts('nobody')).toEqual([])
  })
})

describe('the wall', () => {
  it('fits a handful of posts on one screen', () => {
    // 1440 x 860: the wall is about 900 wide and 748 high.
    for (let n = 1; n <= 12; n++) expect(748 / rowsFor(n, 900, 748, 170)).toBeGreaterThanOrEqual(170)
  })

  it('keeps growing instead of shrinking the pictures when there are many posts', () => {
    const rows = rowsFor(60, 900, 748, 170)
    expect(rows * 170).toBeGreaterThan(748)
    expect(900 / (60 / rows)).toBeGreaterThan(120)
  })

  it('hangs every post once, in order, with no empty row', () => {
    for (let n = 1; n <= 40; n++) {
      const items = Array.from({ length: n }, (_, i) => i)
      const rows = inRows(items, rowsFor(n, 900, 748, 170))
      expect(rows.flat()).toEqual(items)
      expect(rows.every((r) => r.length > 0)).toBe(true)
    }
  })
})

describe('sample posts', () => {
  it('have address-safe, unique ids, a known author and a known discipline', () => {
    expect(new Set(posts.map((p) => p.id)).size).toBe(posts.length)
    for (const p of posts) {
      expect(p.id).toMatch(/^[a-z0-9-]+$/)
      expect(people.some((x) => x.username === p.author)).toBe(true)
      expect(p.disciplines.length).toBeGreaterThan(0)
      expect(new Set(p.disciplines).size).toBe(p.disciplines.length)
      for (const id of p.disciplines) expect(disciplines.map((d) => d.id)).toContain(id)
      expect(p.caption.length).toBeGreaterThan(0)
    }
  })
})
