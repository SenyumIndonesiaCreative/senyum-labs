import { HereLink } from '~/components/here-link'
import { SmileRoom } from '~/components/smile-room'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'

export const meta = () => [{ title: 'Senyum Labs' }]

export default function NotFound() {
  const { t } = useLanguage()
  return (
    <SmileRoom title={t.notFound.title} body={t.notFound.body}>
      <HereLink className="pill up" ref={arrive} to="/">
        {t.notFound.cta}
      </HereLink>
    </SmileRoom>
  )
}
