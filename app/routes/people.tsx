import { Directory } from '~/components/directory'
import { wordsFor } from '~/i18n'
import { pageMeta } from '~/lib/meta'
import type { Route } from './+types/people'

export const meta = ({ location: { pathname } }: Route.MetaArgs) => {
  const t = wordsFor(pathname)
  return pageMeta({ title: t.nav.people, description: t.people.description, path: pathname })
}

/** The same directory as on the home page, at an address of its own. */
export default function People() {
  return <Directory heading="h1" />
}
