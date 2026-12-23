import { Directory } from '~/components/directory'
import { en } from '~/i18n/en'
import { pageMeta } from '~/lib/meta'

export const meta = () => pageMeta({ title: en.nav.people, description: en.people.description, path: '/people' })

/** The same directory as on the home page, at an address of its own. */
export default function People() {
  return <Directory heading="h1" />
}
