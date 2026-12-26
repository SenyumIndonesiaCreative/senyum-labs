/**
 * Which address belongs to which language. English lives at the addresses there always were, and
 * Indonesian at the same ones after /id. The build uses this too, so nothing here may need a browser.
 */
import type { Lang } from '../data/types'

/** An address without its language, and without a slash at the end. */
export const plainWay = (path: string): string => path.replace(/^\/id(?=\/|$)/, '').replace(/\/+$/, '') || '/'

/** Pages that exist in both languages. The rest, such as /join, has one address and follows the visitor. */
const isPlainPublic = (plain: string) => plain === '/' || plain === '/people' || plain.startsWith('/people/')

export const isInBoth = (path: string): boolean => isPlainPublic(plainWay(path))

export const languageOf = (path: string): Lang => (/^\/id(?=[/?#]|$)/.test(path) ? 'id' : 'en')

/** The same page in a language. What follows "?" or "#" stays. */
export function inLanguage(to: string, lang: Lang): string {
  const [, path = '', rest = ''] = to.match(/^([^?#]*)(.*)$/s) ?? []
  // Within the page itself, such as "?post=new".
  if (!path.startsWith('/')) return to
  const plain = plainWay(path)
  if (lang === 'en' || !isPlainPublic(plain)) return plain + rest
  return (plain === '/' ? '/id' : `/id${plain}`) + rest
}

interface Shown {
  people: readonly { username: string }[]
  posts: readonly { author: string; id: string; status: string }[]
}

/** Every page that visitors and search engines may find, by its English address. */
export const publicPages = ({ people, posts }: Shown): string[] => [
  '/',
  '/people',
  ...people.map((p) => `/people/${p.username}`),
  ...posts.filter((p) => p.status === 'published').map((p) => `/people/${p.author}/${p.id}`),
]
