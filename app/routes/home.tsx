import { Directory } from '~/components/directory'
import { Opening } from '~/components/opening'
import { Strings } from '~/components/strings'
import { wordsFor } from '~/i18n'
import { pageMeta } from '~/lib/meta'
import type { Route } from './+types/home'

export const meta = ({ location: { pathname } }: Route.MetaArgs) =>
  pageMeta({ title: 'Senyum Labs', description: wordsFor(pathname).opening.lead, path: pathname })

export default function Home() {
  return (
    <>
      <Opening />
      <Directory heading="h2" />
      <Strings />
    </>
  )
}
