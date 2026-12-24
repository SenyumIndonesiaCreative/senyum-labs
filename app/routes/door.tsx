import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Chips } from '~/components/chips'
import { Frame } from '~/components/frame'
import { HereLink } from '~/components/here-link'
import { Sign } from '~/components/icons'
import { LineField } from '~/components/line-field'
import { MediaImage } from '~/components/media-image'
import { Portfolio } from '~/components/portfolio'
import { Rise } from '~/components/rise'
import { SmileRoom } from '~/components/smile-room'
import { disciplineName } from '~/data/disciplines'
import { isOpen } from '~/data/source'
import type { Person } from '~/data/types'
import { asPerson, ask, everyone, problemOf, type Member, type Problem, type Role } from '~/house'
import { asPost, worksOf, type Work } from '~/house/posts'
import { useMe, usePortrait } from '~/house/use-me'
import { useLanguage } from '~/i18n'
import { en } from '~/i18n/en'
import { arrive } from '~/lib/arrive'
import { isNamed } from '~/lib/directory'
import { pageMeta } from '~/lib/meta'
import { soft } from '~/lib/motion'
import { shuffle, visitSeed } from '~/lib/order'

export const meta = () => pageMeta({ title: en.door.title, description: en.door.description, path: '/door' })

/** Does one thing at a time and says what went wrong. */
function useAsk(done: () => Promise<void>) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem>()
  const run = async (what: () => Promise<unknown>) => {
    setBusy(true)
    setProblem(undefined)
    try {
      await what()
      await done()
    } catch (e) {
      setProblem(problemOf(e))
    }
    setBusy(false)
  }
  return { busy, problem, run }
}
const Trouble = ({ problem }: { problem?: Problem }) => {
  const { t } = useLanguage()
  return problem ? (
    <p className="help wrong" role="alert">
      {t.join.problems[problem]}
    </p>
  ) : null
}

type Batch = Person['batch'] | null
/** A new batch comes every few months, so its number is written instead of chosen from a list. */
function BatchChoice({ id, value, onChange }: { id: string; value: Batch; onChange: (value: Batch) => void }) {
  const { t } = useLanguage()
  const [kind, setKind] = useState(typeof value === 'string' ? value : 'batch')
  const [number, setNumber] = useState(typeof value === 'number' ? String(value) : '')
  const tell = (kind: string, number: string) => {
    setKind(kind)
    setNumber(number)
    onChange(kind === 'home' || kind === 'friend' ? kind : Number(number) || null)
  }
  return (
    <div className="belongs">
      <div className="many">
        <p className="legend" aria-hidden="true">
          {t.door.shownAs}
        </p>
        <Chips
          name={`kind-${id}`}
          label={t.door.shownAs}
          choices={[
            { value: 'batch', label: t.door.aBatch },
            { value: 'home', label: <bdi lang="id">{t.people.kin.home}</bdi> },
            { value: 'friend', label: <bdi lang="id">{t.people.kin.friend}</bdi> },
          ]}
          value={kind}
          onChange={(next) => tell(next, number)}
        />
      </div>
      <div className={kind === 'batch' ? 'fold open' : 'fold'} inert={kind !== 'batch'}>
        <div>
          <LineField
            label={t.door.batchNumber}
            value={number}
            max={3}
            plain
            numeric
            onChange={(text) => tell('batch', text.replace(/\D/g, '').replace(/^0+/, ''))}
          />
        </div>
      </div>
    </div>
  )
}

/** What hangs on someone's wall, also what an admin took down. */
function useWall(id: string) {
  const [works, setWorks] = useState<Work[]>()
  const load = useCallback(async () => setWorks((await worksOf(id)).filter((w) => w.published)), [id])
  useEffect(() => void load().catch(() => {}), [load])
  return [works, load] as const
}

/** For admins: taking down one post of someone else, with a word on why. */
function TheirWork({ who }: { who: Member }) {
  const { lang, t } = useLanguage()
  const m = t.door
  const [works, load] = useWall(who.id)
  const [chosen, setChosen] = useState<string>()
  const [why, setWhy] = useState('')
  const { busy, problem, run } = useAsk(load)
  const it = works?.find((w) => w.id === chosen)
  if (!works?.length) return works ? <p className="help">{m.noWork}</p> : null
  return (
    <div className="theirs">
      <p className="legend">{m.work}</p>
      <ul>
        {works.map((w) => {
          const name = w.client || w.caption || disciplineName(w.discipline ?? '', lang)
          return (
            <li key={w.id}>
              <button
                type="button"
                className={w.hidden ? 'cover away' : 'cover'}
                aria-pressed={w.id === chosen}
                aria-label={w.hidden ? `${name}, ${m.isHidden}` : name}
                onClick={() => setChosen(w.id === chosen ? undefined : w.id)}
              >
                {w.files[0] && <MediaImage media={w.files[0].media} alt="" draggable={false} fallback={<span />} />}
              </button>
            </li>
          )
        })}
      </ul>
      <div className={it ? 'fold open' : 'fold'} inert={!it}>
        <div>
          {it?.hidden ? (
            <>
              <p className="help">
                {m.isHidden}: {it.hidden}
              </p>
              <button
                type="button"
                className="pill"
                disabled={busy}
                onClick={() => void run(() => ask('show_post', { which: it.id }))}
              >
                {m.showWork}
              </button>
            </>
          ) : (
            <>
              <LineField label={m.whyHide} hint={m.whyHideHint} value={why} max={500} long onChange={setWhy} />
              <button
                type="button"
                className="pill"
                disabled={busy || !it || !why.trim()}
                onClick={() =>
                  void run(async () => {
                    await ask('hide_post', { which: it!.id, words: why })
                    setWhy('')
                  })
                }
              >
                {m.hideWork}
              </button>
            </>
          )}
        </div>
      </div>
      <Trouble problem={problem} />
    </div>
  )
}

/** Someone who waits: their frame, their words, and the choice to open or not. */
function Guest({ who, me, onDone }: { who: Member; me: Member; onDone: () => Promise<void> }) {
  const { t } = useLanguage()
  const m = t.door
  const portrait = usePortrait(who)
  const [batch, setBatch] = useState<Batch>(who.batch)
  const [back, setBack] = useState(false)
  const [words, setWords] = useState('')
  const { busy, problem, run } = useAsk(onDone)
  const mayNot = who.id === me.id && me.role !== 'admin'
  return (
    <article className="guest" data-person={who.id}>
      <Frame portrait={portrait} name={who.name ?? ''} disciplines={who.disciplines} batch={batch} />
      <div>
        <p className="said up" ref={arrive} lang={who.introLang}>
          {who.intro}
        </p>
        <p className="where up" ref={arrive}>
          /people/{who.username}{' '}
          <HereLink className="word" to={`/door?look=${who.id}`}>
            {m.seePage}
          </HereLink>
        </p>
        {mayNot ? (
          <p className="help">{m.yourself}</p>
        ) : (
          <>
            <BatchChoice id={who.id} value={batch} onChange={setBatch} />
            <div className="acts">
              <button
                type="button"
                className="pill"
                disabled={busy || !batch}
                onClick={() => void run(() => ask('approve_page', { person: who.id, in_batch: String(batch) }))}
              >
                {m.welcome}
              </button>
              <button type="button" className="pill line" aria-expanded={back} onClick={() => setBack(!back)}>
                {m.giveBack}
              </button>
            </div>
            <div className={back ? 'fold open' : 'fold'} inert={!back}>
              <div>
                <LineField label={m.words} hint={m.wordsHint} value={words} max={500} long onChange={setWords} />
                <button
                  type="button"
                  className="pill"
                  disabled={busy || !words.trim()}
                  onClick={() => void run(() => ask('return_page', { person: who.id, words }))}
                >
                  {m.sendWords}
                </button>
              </div>
            </div>
          </>
        )}
        <Trouble problem={problem} />
      </div>
    </article>
  )
}

/** One line per person. It unfolds into what can be changed about them. */
function Someone({ who, me, onDone }: { who: Member; me: Member; onDone: () => Promise<void> }) {
  const { t } = useLanguage()
  const m = t.door
  const [open, setOpen] = useState(false)
  // Their work is only fetched for whoever wants to see it.
  const [opened, setOpened] = useState(false)
  if (open && !opened) setOpened(true)
  const portrait = usePortrait(who)
  // Until someone picks another one here, it shows what is saved.
  const [picked, setPicked] = useState<Batch>()
  const batch = picked === undefined ? who.batch : picked
  const { busy, problem, run } = useAsk(onDone)
  const name = who.name ?? m.noName
  const inside = who.status === 'approved' || who.status === 'offline'
  const mayRole = who.id !== me.id && (me.role === 'admin' || who.role !== 'admin')
  const roles = (['contributor', 'reviewer', 'admin'] as const).filter((r) => me.role === 'admin' || r !== 'admin')
  return (
    <li className={open ? 'someone open' : 'someone'} data-person={who.id}>
      <button type="button" aria-expanded={open} aria-label={m.more(name)} onClick={() => setOpen(!open)}>
        <span className="face">{portrait && <img src={portrait.photo} alt="" draggable={false} />}</span>
        <span className="called">{name}</span>
        <span className="now">{m.status[who.status]}</span>
        <Sign of="down" />
      </button>
      <div className={open ? 'fold open' : 'fold'} inert={!open}>
        <div>
          {portrait && who.username && (
            <HereLink className="word" to={`/door?look=${who.id}`}>
              {m.seePage}
            </HereLink>
          )}
          {inside && (
            <>
              <BatchChoice key={String(who.batch)} id={`in-${who.id}`} value={batch} onChange={setPicked} />
              <div className="acts">
                <button
                  type="button"
                  className="pill"
                  disabled={busy || !batch || batch === who.batch}
                  onClick={() => void run(() => ask('set_batch', { person: who.id, in_batch: String(batch) }))}
                >
                  {m.saveBatch}
                </button>
                <button
                  type="button"
                  className="pill line"
                  disabled={busy}
                  onClick={() =>
                    void run(() => ask('set_offline', { person: who.id, away: who.status === 'approved' }))
                  }
                >
                  {who.status === 'approved' ? m.takeOffline : m.putBack}
                </button>
              </div>
            </>
          )}
          {opened && inside && me.role === 'admin' && who.id !== me.id && <TheirWork who={who} />}
          {mayRole ? (
            <div className="many">
              <p className="legend" aria-hidden="true">
                {m.may}
              </p>
              <Chips
                name={`role-${who.id}`}
                label={m.may}
                choices={roles.map((r) => ({ value: r, label: m.roles[r] }))}
                value={who.role}
                onChange={(role) => void run(() => ask('set_role', { person: who.id, new_role: role as Role }))}
              />
            </div>
          ) : (
            <p className="help">
              {m.may}: {m.roles[who.role]}. {who.id === me.id ? m.ownRole : m.adminsOnly}
            </p>
          )}
          <Trouble problem={problem} />
        </div>
      </div>
    </li>
  )
}

function Preview({ who }: { who: Member }) {
  const m = useLanguage().t.door
  const navigate = useNavigate()
  const portrait = usePortrait(who)
  const [params] = useSearchParams()
  const works = useWall(who.id)[0]
  if (!portrait) return null
  const back = () => void navigate(-1)
  const home = `?look=${who.id}`
  const posts = (works ?? []).filter((w) => !w.hidden).flatMap((w) => asPost(w, who.username ?? '') ?? [])
  const first = who.name?.split(' ')[0] ?? ''
  return (
    <>
      <Portfolio
        person={asPerson(who, portrait)}
        open={posts.find((p) => p.id === params.get('open'))}
        preview={{ posts, home, to: (p) => `${home}&open=${p.id}`, onBack: back }}
      />
      <div className="notice">
        <p>{isOpen && who.status === 'approved' ? m.previewOpen(first) : m.previewNote(first)}</p>
        <button type="button" className="pill" onClick={back}>
          {m.previewBack}
        </button>
      </div>
    </>
  )
}

function House({ me }: { me: Member }) {
  const { t } = useLanguage()
  const m = t.door
  const [params] = useSearchParams()
  const [all, setAll] = useState<Member[]>()
  const [problem, setProblem] = useState<Problem>()
  const [query, setQuery] = useState('')
  const [late, setLate] = useState(false)
  useEffect(() => void ask('site_trouble').then(setLate, () => {}), [])

  const load = useCallback(async () => {
    // Stirred like everywhere else, also here: nobody is first because of when they came.
    const next = shuffle(await everyone(), visitSeed())
    await soft(() => setAll(next))
  }, [])
  useEffect(() => {
    load().catch((e) => setProblem(problemOf(e)))
    const again = () => document.visibilityState === 'visible' && void load().catch(() => {})
    document.addEventListener('visibilitychange', again)
    return () => document.removeEventListener('visibilitychange', again)
  }, [load])

  const found = all?.filter((who) => isNamed(who.name ?? '', query)) ?? []
  const seen = all?.find((p) => p.id === params.get('look'))
  if (seen) return <Preview who={seen} />
  const waiting = all?.filter((p) => p.status === 'waiting') ?? []
  return (
    <section className="hall">
      <header>
        <Rise as="h1">{m.title}</Rise>
        {all && (
          <p className="lead up" ref={arrive} role="status">
            {waiting.length ? m.waiting(waiting.length) : m.nobody}
          </p>
        )}
        {late && (
          <p className="help wrong" role="alert">
            {m.late}
          </p>
        )}
        <Trouble problem={problem} />
      </header>
      {waiting.map((who) => (
        <Guest key={who.id} who={who} me={me} onDone={load} />
      ))}
      {all && (
        <div className="folk">
          <div className="top">
            <Rise as="h2">{m.everyone}</Rise>
            <LineField label={m.find} value={query} onChange={setQuery} plain />
          </div>
          {found.length ? (
            <ul>
              {found.map((who) => (
                <Someone key={who.id} who={who} me={me} onDone={load} />
              ))}
            </ul>
          ) : (
            <p className="help">{m.none}</p>
          )}
        </div>
      )}
    </section>
  )
}

export default function Door() {
  const { t } = useLanguage()
  const { visit, again } = useMe()
  if (visit.state === 'looking')
    return (
      <section className="nobody">
        <p className="wait" role="status">
          {t.join.looking}
        </p>
      </section>
    )
  if (visit.state === 'lost')
    return (
      <SmileRoom title={t.join.lost} body={t.join.lostBody}>
        <button type="button" className="pill up" ref={arrive} onClick={again}>
          {t.join.again}
        </button>
      </SmileRoom>
    )
  if (visit.state === 'out' || visit.me.role === 'contributor')
    return (
      <SmileRoom title={t.door.notYours} body={t.door.notYoursBody}>
        <HereLink className="pill up" ref={arrive} to="/join">
          {visit.state === 'out' ? t.door.signIn : t.door.toMine}
        </HereLink>
      </SmileRoom>
    )
  return <House me={visit.me} />
}
