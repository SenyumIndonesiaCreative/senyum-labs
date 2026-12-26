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

/** What a post is called, on its window and wherever its link goes. */
export const titleOf = ({ name }: Pick<Person, 'name'>, { client }: Pick<Post, 'client'>) =>
  [name, client].filter(Boolean).join(', ')

/**
 * The tabs of a portfolio: only disciplines with published work, in the order
 * that work appears. A post that is several things counts for each. What a person says they do never adds a tab by itself.
 */
export const portfolioTabs = (published: readonly Post[]): string[] => [
  ...new Set(published.flatMap((p) => p.disciplines)),
]
