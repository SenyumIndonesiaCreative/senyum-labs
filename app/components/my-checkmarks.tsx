import { Doing } from './doing'
import { disciplineName } from '~/data/disciplines'
import { ask, member, type Member } from '~/house'
import type { Work } from '~/house/posts'
import { useAsk } from '~/house/use-ask'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { soft } from '~/lib/motion'
import { Tick } from './icons'
import { Rise } from './rise'
import { Trouble } from './trouble'

/** One line for each discipline on someone's page: whether it has a checkmark, and the way to one. */
export function MyCheckmarks({ me, setMe, works }: { me: Member; setMe: (me: Member) => void; works: readonly Work[] }) {
  const { lang, t } = useLanguage()
  const m = t.checkmarks
  const { busy, problem, run } = useAsk(async () => {
    const next = await member(me.id)
    await soft(() => setMe(next))
  })
  return (
    <section className="mine checks" id="checkmarks">
      <header>
        <div>
          <Rise as="h2">{m.title}</Rise>
          <p className="lead up" ref={arrive}>
            {m.lead}
          </p>
        </div>
      </header>
      <ul>
        {me.disciplines.map((id) => {
          const name = disciplineName(id, lang)
          const has = me.checkmarks.includes(id)
          const request = me.requests.find((r) => r.discipline === id)
          const asked = request?.state === 'asked'
          const ready = works.some((w) => w.published && !w.hidden && w.disciplines.includes(id))
          const again = request?.state === 'not yet' || request?.state === 'taken back'
          const state = has
            ? m.given
            : asked
              ? m.asked
              : request?.state === 'taken back'
                ? m.takenBack
                : again
                  ? m.notYet
                  : ready
                    ? ''
                    : m.noWork
          return (
            <li key={id} className="up" ref={arrive}>
              <h3>
                {name}
                {has && <Tick of={id} />}
              </h3>
              <div>
                {state && <p className="quiet">{state}</p>}
                {request?.note && (
                  <blockquote>
                    <p>{request.note}</p>
                  </blockquote>
                )}
                {again && !ready && <p className="quiet">{m.noWork}</p>}
              </div>
              {!has && !asked && ready && (
                <Doing
                  busy={busy}
                  type="button"
                  className="pill line"
                  aria-label={again ? m.askAgainFor(name) : m.askFor(name)}
                  onClick={() => void run(() => ask('ask_checkmark', { in_discipline: id }))}
                >
                  {again ? m.askAgain : m.ask}
                </Doing>
              )}
            </li>
          )
        })}
      </ul>
      <Trouble problem={problem} />
    </section>
  )
}
