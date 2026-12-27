import { useLanguage } from '~/i18n'
import { useWait } from '~/lib/waiting'

/** A page that isn't here yet. The logo in the header shows the wait. */
export function Wait() {
  useWait(true)
  return (
    <section className="nobody">
      <p className="wait" role="status">
        {useLanguage().t.join.looking}
      </p>
    </section>
  )
}
