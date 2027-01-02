import { useEffect, useState } from 'react'
import { ask, member, type Certificate, type Member } from '~/house'
import { fromLink, LinkError, OPENS_AT, type Work } from '~/house/posts'
import { useAsk } from '~/house/use-ask'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { drive, type LinkProblem } from '~/lib/media'
import { soft } from '~/lib/motion'
import { Doing } from './doing'
import { Sign } from './icons'
import { LineField } from './line-field'
import { MediaImage } from './media-image'
import { Rise } from './rise'
import { Trouble } from './trouble'

function Sheet({ it }: { it: Certificate }) {
  const { t } = useLanguage()
  return (
    <span className="parch">
      <MediaImage media={it.media} alt="" draggable={false} fallback={<span className="lost">{t.certificates.noPicture}</span>} />
    </span>
  )
}

const useDay = () => {
  const { lang } = useLanguage()
  const day = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric' })
  return (it: Certificate) => day.format(new Date(it.givenAt))
}

/** Where the certificate will be: closed until there is enough work on the wall, then waiting for its file. */
function Empty({ n }: { n: number }) {
  const m = useLanguage().t.certificates
  const open = n >= OPENS_AT
  return (
    <li className="up" ref={arrive}>
      <span className={open ? 'parch unopened nearly' : 'parch unopened'}>
        <span className="keyhole">
          <Sign of={open ? 'page' : 'lock'} />
        </span>
        <span className="toward" aria-hidden="true">
          {Array.from({ length: OPENS_AT }, (_, i) => (
            <i key={i} className={i < n ? 'on' : undefined} style={{ transitionDelay: `${i * 70}ms` }} />
          ))}
        </span>
      </span>
      <div>
        <p className="quiet">{open ? m.coming : m.count(n, OPENS_AT)}</p>
      </div>
    </li>
  )
}

/** What the house gives someone to keep. It opens with their seventh post, and nobody else is told about it. */
export function MyCertificates({ me, setMe, works }: { me: Member; setMe: (me: Member) => void; works: readonly Work[] }) {
  const m = useLanguage().t.certificates
  const day = useDay()
  const n = works.filter((w) => w.published && !w.hidden).length
  const open = n >= OPENS_AT
  const mine = open ? me.certificates : []
  // The database keeps the link to itself until then, so it is asked again once the last post is up.
  const unseen = open && !mine.length
  useEffect(() => {
    if (!unseen) return
    let gone = false
    member(me.id).then(
      (next) => !gone && next.certificates.length > 0 && void soft(() => setMe(next)),
      () => {},
    )
    return () => {
      gone = true
    }
  }, [unseen, me.id, setMe])
  return (
    <section className="mine awards" id="certificates">
      <header>
        <div>
          <Rise as="h2">{m.title(mine.length || 1)}</Rise>
          <p className="lead up" ref={arrive}>
            {mine.length ? m.lead(mine.length) : open ? m.leadReady : m.leadLocked(OPENS_AT)}
          </p>
        </div>
      </header>
      <ul>
        {!mine.length && <Empty n={n} />}
        {mine.map((it) => (
          <li key={it.id} className="up" ref={arrive}>
            <Sheet it={it} />
            <div>
              <p className="quiet">{m.given(day(it))}</p>
              {/* Google sends the file itself, so the page stays where it is. */}
              <a className="pill" href={drive.fileUrl(it.media)} rel="noreferrer" aria-label={m.downloadOf(day(it))}>
                <Sign of="save" />
                {m.download}
              </a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** For reviewers and admins: giving someone a certificate, and taking back a wrong one. */
export function TheirCertificates({ who, me, onDone }: { who: Member; me: Member; onDone: () => Promise<void> }) {
  const { t } = useLanguage()
  const m = t.certificates
  const day = useDay()
  const [link, setLink] = useState('')
  const [wrong, setWrong] = useState<LinkProblem>()
  const [chosen, setChosen] = useState<string>()
  const { busy, problem, run } = useAsk(onDone)
  const taking = who.certificates.find((c) => c.id === chosen)
  // The database asks the same.
  if (who.id === me.id && me.role !== 'admin') return null

  const give = () => {
    try {
      const { fileId, originalUrl, resourceKey } = fromLink(link)
      setWrong(undefined)
      void run(async () => {
        await ask('give_certificate', {
          whose: who.id,
          in_file: fileId,
          in_url: originalUrl,
          ...(resourceKey && { in_key: resourceKey }),
        })
        setLink('')
      })
    } catch (e) {
      setWrong(e instanceof LinkError ? e.problem : 'not-supported')
    }
  }
  return (
    <div className="given awarded">
      <p className="legend">{m.theirs}</p>
      {who.certificates.length > 0 && (
        <ul>
          {who.certificates.map((it) => (
            <li key={it.id}>
              <button
                type="button"
                aria-pressed={it.id === chosen}
                aria-label={m.given(day(it))}
                onClick={() => setChosen(it.id === chosen ? undefined : it.id)}
              >
                <Sheet it={it} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={taking ? 'fold open' : 'fold'} inert={!taking}>
        <div>
          <p className="help">{m.takeHint}</p>
          <Doing
            busy={busy}
            type="button"
            className="pill line"
            disabled={!taking}
            onClick={() =>
              void run(async () => {
                await ask('take_certificate', { which: chosen! })
                setChosen(undefined)
              })
            }
          >
            {m.take}
          </Doing>
        </div>
      </div>
      <LineField
        label={m.link}
        hint={m.linkHint(OPENS_AT)}
        problem={wrong && t.driveTest.problems[wrong]}
        value={link}
        max={500}
        plain
        onChange={(text) => {
          setWrong(undefined)
          setLink(text)
        }}
      />
      <Doing busy={busy} type="button" className="pill" disabled={!link.trim()} onClick={give}>
        {m.give}
      </Doing>
      <Trouble problem={problem} />
    </div>
  )
}
