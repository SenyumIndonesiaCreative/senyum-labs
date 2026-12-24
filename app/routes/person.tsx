import { Portfolio } from '~/components/portfolio'
import { findPerson } from '~/data/people'
import { pageMeta } from '~/lib/meta'
import { publishedPosts } from '~/lib/portfolio'
import type { Route } from './+types/person'
import NotFound from './not-found'

export const meta = ({ params }: Route.MetaArgs) => {
  const person = findPerson(params.username)
  if (!person) return [{ title: 'Senyum Labs' }]
  const home = `/people/${person.username}`
  const post = publishedPosts(person.username).find((p) => p.id === params.post)
  return post
    ? pageMeta({
        title: [person.name, post.client].filter(Boolean).join(', '),
        description: post.caption || person.intro,
        path: `${home}/${post.id}`,
      })
    : pageMeta({ title: person.name, description: person.intro, path: home })
}

export default function PersonPage({ params }: Route.ComponentProps) {
  const person = findPerson(params.username)
  if (!person) return <NotFound />
  // An address of a post that is gone still leads to the person.
  const open = publishedPosts(person.username).find((p) => p.id === params.post)
  return <Portfolio key={person.username} person={person} open={open} />
}
