import { posts as everyPost } from '~/data/posts'
import type { Person, Post } from '~/data/types'

/** Everyone's published work by author, so that finding one person's posts takes no longer when more people join. */
const shelves = new Map<string, Post[]>()
for (const post of everyPost) {
  if (post.status !== 'published') continue
  const shelf = shelves.get(post.author)
  if (shelf) shelf.push(post)
  else shelves.set(post.author, [post])
}

/** What visitors may see of someone's work, in the author's own order. */
export const publishedPosts = (username: Person['username'], posts: readonly Post[] = everyPost): readonly Post[] =>
  posts === everyPost
    ? (shelves.get(username) ?? [])
    : posts.filter((p) => p.author === username && p.status === 'published')

/**
 * The tabs of a portfolio: only disciplines with published work, in the order
 * that work appears. A post that is several things counts for each. What a person says they do never adds a tab by itself.
 */
export const portfolioTabs = (published: readonly Post[]): string[] => [
  ...new Set(published.flatMap((p) => p.disciplines)),
]

/**
 * How many rows let every post fit on one screen with frames as close to
 * square as the space allows. When there are too many posts for that, rows stop
 * shrinking at `least` and the page grows instead.
 */
export function rowsFor(count: number, width: number, height: number, least: number): number {
  let best = 1
  let off = Infinity
  for (let r = 1; r <= count; r++) {
    const tall = Math.max(height, r * least) / r
    const o = Math.abs(Math.log((width * r) / count / tall))
    if (o < off) {
      off = o
      best = r
    }
  }
  return best
}

/** Splits posts over rows as evenly as possible, keeping their order. */
export const inRows = <T>(items: readonly T[], rows: number): T[][] =>
  Array.from({ length: rows }, (_, i) =>
    items.slice(Math.floor((i * items.length) / rows), Math.floor(((i + 1) * items.length) / rows)),
  )
