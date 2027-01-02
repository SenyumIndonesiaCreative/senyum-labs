import { useState } from 'react'
import { ask, type Certificate, type Member } from '~/house'
import { fromLink, LinkError } from '~/house/posts'
import { useAsk } from '~/house/use-ask'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { drive, type LinkProblem } from '~/lib/media'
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

/** What the house gave someone to keep. Without one there is nothing here, so nobody feels left out. */
export function MyCertificates({ me }: { me: Member }) {
  const m = useLanguage().t.certificates
  const day = useDay()
  const n = me.certificates.length
  if (!n) return null
  return (
    <section className="mine awards" id="certificates">
      <header>
        <div>
          <Rise as="h2">{m.title(n)}</Rise>
          <p className="lead up" ref={arrive}>
            {m.lead(n)}
          </p>
        </div>
      </header>
      <ul>
        {me.certificates.map((it) => (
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
        hint={m.linkHint}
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
