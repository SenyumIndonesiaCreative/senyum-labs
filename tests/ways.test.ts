import { matchRoutes, type RouteObject } from 'react-router'
import { describe, expect, it } from 'vitest'
import { wholeAddress } from '~/lib/address'
import { pageMeta } from '~/lib/meta'
import { inLanguage, isInBoth, languageOf, plainWay, publicPages } from '~/lib/ways'
import routes from '~/routes'

describe('addresses in two languages', () => {
  it.each([
    ['/', '/id'],
    ['/people', '/id/people'],
    ['/people/ayu', '/id/people/ayu'],
    ['/people/ayu/pasar-pagi', '/id/people/ayu/pasar-pagi'],
    ['/#people', '/id#people'],
    ['/people/ayu?x=1#y', '/id/people/ayu?x=1#y'],
  ])('%s and %s are the same page', (english, indonesian) => {
    expect(inLanguage(english, 'id')).toBe(indonesian)
    expect(inLanguage(indonesian, 'en')).toBe(english)
    expect(inLanguage(indonesian, 'id')).toBe(indonesian)
    expect(inLanguage(english, 'en')).toBe(english)
    expect(languageOf(english)).toBe('en')
    expect(languageOf(indonesian)).toBe('id')
  })

  it('leaves the pages of the house at one address', () => {
    for (const page of ['/join', '/door?look=1', '/drive-test', '?post=new']) {
      expect(inLanguage(page, 'id')).toBe(page)
      expect(isInBoth(page)).toBe(false)
    }
  })

  it('is not fooled by names that begin with "id"', () => {
    expect(languageOf('/ideas')).toBe('en')
    expect(plainWay('/ideas')).toBe('/ideas')
    expect(inLanguage('/people/id', 'id')).toBe('/id/people/id')
    expect(plainWay('/id/people/id/')).toBe('/people/id')
  })
})

describe('the pages themselves', () => {
  const tree = routes as unknown as RouteObject[]
  const found = (path: string) => {
    const hit = matchRoutes(tree, path)?.at(-1)
    return [(hit?.route as { file?: string }).file, hit?.params]
  }
  const pages = publicPages({
    people: [{ username: 'ayu' }],
    posts: [
      { author: 'ayu', id: 'pasar-pagi', status: 'published' },
      { author: 'ayu', id: 'secret', status: 'draft' },
    ],
  })

  it('lists what is public, and no drafts', () => {
    expect(pages).toEqual(['/', '/people', '/people/ayu', '/people/ayu/pasar-pagi'])
  })

  it('keeps every address from before, and opens the same page in Indonesian', () => {
    const before = {
      '/': 'routes/home.tsx',
      '/people': 'routes/people.tsx',
      '/people/ayu': 'routes/person.tsx',
      '/people/ayu/pasar-pagi': 'routes/person.tsx',
    }
    expect(Object.fromEntries(pages.map((page) => [page, found(page)[0]]))).toEqual(before)
    for (const page of pages) expect(found(inLanguage(page, 'id'))).toEqual(found(page))
    for (const page of ['/join', '/door', '/drive-test']) expect(found(page)[0]).toBe(`routes${page}.tsx`)
    expect(found('/nothing')[0]).toBe('routes/not-found.tsx')
  })

  it('tells search engines about both languages, from both', () => {
    const says = (path: string) =>
      (pageMeta({ title: 'Ayu', description: '', path }) as Record<string, string>[])
        .filter((m) => m.tagName === 'link')
        .map((m) => [m.hrefLang ?? m.rel, m.href!.replace(wholeAddress('/'), '/')])
    const both = [
      ['en', '/people/ayu/'],
      ['id', '/id/people/ayu/'],
      ['x-default', '/people/ayu/'],
    ]
    expect(says('/people/ayu')).toEqual([['canonical', '/people/ayu/'], ...both])
    expect(says('/id/people/ayu/')).toEqual([['canonical', '/id/people/ayu/'], ...both])
  })
})
