import { Portfolio } from '~/components/portfolio'
import { findPerson } from '~/data/people'
import { pageMeta } from '~/lib/meta'
import { publishedPosts, titleOf } from '~/lib/portfolio'
import { inLanguage, languageOf } from '~/lib/ways'
import type { Route } from './+types/person'
import NotFound from './not-found'

export const meta = ({ params, location }: Route.MetaArgs) => {
  const person = findPerson(params.username)
  if (!person) return [{ title: 'Senyum Labs' }]
  const home = inLanguage(`/people/${person.username}`, languageOf(location.pathname))
  const post = publishedPosts(person.username).find((p) => p.id === params.post)
  return post
    ? pageMeta({
        title: titleOf(person, post),
        description: post.caption || person.intro,
        path: `${home}/${post.id}`,
        card: `${person.username}/${post.id}`,
      })
    : pageMeta({ title: person.name, description: person.intro, path: home, card: person.username })
}

export default function PersonPage({ params }: Route.ComponentProps) {
  const person = findPerson(params.username)
  if (!person) return <NotFound />
  // An address of a post that is gone still leads to the person.
  const open = publishedPosts(person.username).find((p) => p.id === params.post)
  return <Portfolio key={person.username} person={person} open={open} />
}
