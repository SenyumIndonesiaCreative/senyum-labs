import { Directory } from '~/components/directory'
import { Opening } from '~/components/opening'
import { Strings } from '~/components/strings'
import { en } from '~/i18n/en'
import { pageMeta } from '~/lib/meta'

export const meta = () => pageMeta({ title: 'Senyum Labs', description: en.opening.lead, path: '/' })

export default function Home() {
  return (
    <>
      <Opening />
      <Directory heading="h2" />
      <Strings />
    </>
  )
}
