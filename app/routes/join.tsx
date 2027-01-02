import { Wait } from '~/components/wait'
import { Doing } from '~/components/doing'
import { useEffect, useRef, useState, type DragEvent } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { Chips } from '~/components/chips'
import { Choices } from '~/components/choices'
import { Frame } from '~/components/frame'
import { HereLink } from '~/components/here-link'
import { LineField } from '~/components/line-field'
import { MyCertificates } from '~/components/certificates'
import { MyCheckmarks } from '~/components/my-checkmarks'
import { MyWork } from '~/components/my-work'
import { Portfolio } from '~/components/portfolio'
import { Mover, PortraitTools } from '~/components/portrait-maker'
import { PostDesk } from '~/components/post-desk'
import { Rise } from '~/components/rise'
import { SignIn } from '~/components/sign-in'
import { SmileRoom } from '~/components/smile-room'
import { disciplineName, onOffer } from '~/data/disciplines'
import { isOpen } from '~/data/source'
import type { Lang } from '~/data/types'
import { asPerson, ask, deleteAccount, hang, member, problemOf, signOut } from '~/house'
import type { Member, Problem } from '~/house'
import { asPost } from '~/house/posts'
import { useDarkroom } from '~/house/use-darkroom'
import { useMe, usePortrait } from '~/house/use-me'
import { useWorks } from '~/house/use-works'
import { isAddress, toAddress, usePage, type PageDraft } from '~/house/use-page'
import { useLanguage } from '~/i18n'
import { en } from '~/i18n/en'
import { arrive } from '~/lib/arrive'
import { innerMeta } from '~/lib/meta'
import { soft } from '~/lib/motion'
import { sameName, tidyName } from '~/lib/names'

export const meta = () => innerMeta(en.join.title, en.join.description)

const firstName = (name: string | null) => name?.trim().split(' ')[0] ?? ''

/** A name that was turned down at the door can't be sent in again. */
const isRefused = (me: Member, name: string | null) => me.refusedName !== null && sameName(name ?? '', me.refusedName)

/** What someone writes about themselves. */
function Fields({ me, page }: { me: Member; page: PageDraft }) {
  const { lang, t } = useLanguage()
  const m = t.join
  const { words, write, problem } = page
  const fixed = me.status === 'approved' || me.status === 'offline'
  const writing = me.status === 'draft' || me.status === 'returned'
  // Until someone chooses an address themselves, it follows their name.
  // After a name was turned down, an address made of it goes along with the new one.
  const [own, setOwn] = useState(
    () => !!me.username && !(me.refusedName && me.username === toAddress(me.refusedName).replace(/-$/, '')),
  )
  const address = words.username ?? ''
  const full = `${location.host}${import.meta.env.BASE_URL}people/${address || '…'}`
  return (
    <>
      <LineField
        label={m.name}
        hint={m.nameHint}
        problem={writing && isRefused(me, words.name) ? m.nameRefused : undefined}
        value={words.name ?? ''}
        max={60}
        autoComplete="name"
        onChange={(name) => write(own || fixed ? { name } : { name, username: toAddress(name).replace(/-$/, '') })}
        onLeave={() => {
          const name = tidyName(words.name ?? '')
          if (name !== (words.name ?? '')) write({ name })
        }}
      />
      {fixed ? (
        <p className="help up" ref={arrive}>
          {m.addressFixed(full)}
        </p>
      ) : (
        <LineField
          label={m.address}
          hint={m.addressHint(full)}
          problem={
            problem === 'taken' ? m.addressTaken : address && !isAddress(address) ? m.addressWrong : undefined
          }
          value={address}
          max={30}
          plain
          onChange={(text) => {
            setOwn(!!text)
            write({ username: toAddress(text) })
          }}
        />
      )}
      <LineField
        label={m.intro}
        hint={m.introHint}
        value={words.intro ?? ''}
        max={160}
        left={m.left}
        long
        lang={words.introLang}
        onChange={(intro) => write({ intro })}
      />
      <div className="many up" ref={arrive}>
        <p className="legend" aria-hidden="true">
          {m.introLang}
        </p>
        <Chips
          name="intro-lang"
          label={m.introLang}
          choices={[
            { value: 'id', label: <bdi lang="id">Bahasa Indonesia</bdi> },
            { value: 'en', label: <bdi lang="en">English</bdi> },
          ]}
          value={words.introLang}
          onChange={(introLang) => write({ introLang: introLang as Lang })}
        />
      </div>
      <Choices
        label={m.disciplines}
        hint={m.disciplinesHint}
        choices={onOffer(words.disciplines).map((d) => ({ value: d.id, label: disciplineName(d.id, lang) }))}
        value={words.disciplines}
        onChange={(chosen) => write({ disciplines: chosen })}
      />
    </>
  )
}

/** For reviewers and admins: taking their own page away. Everyone else asks one of them. */
function Leaving({ me, setMe }: { me: Member; setMe: (me: Member) => void }) {
  const m = useLanguage().t.join
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem>()
  if (me.role === 'contributor') {
    return me.status === 'approved' ? <p className="quiet">{m.leaving.ask}</p> : null
  }
  const run = async (what: () => Promise<void>) => {
    setBusy(true)
    setProblem(undefined)
    try {
      await what()
    } catch (e) {
      setProblem(problemOf(e))
    }
    setBusy(false)
  }
  return (
    <div className="leaving">
      <div className="acts">
        {(me.status === 'approved' || me.status === 'offline') && (
          <Doing
            busy={busy}
            type="button"
            className="word"
            onClick={() =>
              void run(async () => {
                await ask('set_offline', { person: me.id, away: me.status === 'approved' })
                const next = await member(me.id)
                void soft(() => setMe(next))
              })
            }
          >
            {me.status === 'approved' ? m.leaving.offline : m.leaving.online}
          </Doing>
        )}
        <button type="button" className="word" aria-expanded={sure} onClick={() => setSure(!sure)}>
          {m.leaving.delete}
        </button>
      </div>
      <div className={sure ? 'fold open' : 'fold'} inert={!sure}>
        <div>
          <p>{m.leaving.sure}</p>
          <div className="acts">
            <button type="button" className="pill" onClick={() => setSure(false)}>
              {m.leaving.no}
            </button>
            <Doing
              busy={busy}
              type="button"
              className="pill line"
              onClick={() => void run(() => deleteAccount(me.id))}
            >
              {m.leaving.yes}
            </Doing>
          </div>
        </div>
      </div>
      {problem && (
        <p className="help wrong" role="alert">
          {m.problems[problem]}
        </p>
      )}
    </div>
  )
}

/** What just happened at the desk, for the words above the wall. Empty when someone only came back. */
type Done = '' | keyof ReturnType<typeof useLanguage>['t']['work']['done']

/** Someone's own page, from the first letter to the day it is approved. */
function Room({ me, setMe }: { me: Member; setMe: (me: Member) => void }) {
  const { lang, t } = useLanguage()
  const m = t.join
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { state: from } = useLocation() as { state: { done?: Done } | null }
  const my = useWorks(me.id)
  const page = usePage(me, setMe)
  const dark = useDarkroom()
  const stored = usePortrait(me)
  const [keeping, setKeeping] = useState(false)
  const [notKept, setNotKept] = useState(false)
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState<Problem>()
  const [over, setOver] = useState(false)
  const writing = me.status === 'draft' || me.status === 'returned'
  const [changing, setChanging] = useState(false)
  const open = writing || changing

  const { words } = page
  const portrait = dark.print?.portrait ?? stored
  /** The page as it would be if everything on the screen were saved. */
  const wished: Member = {
    ...me,
    ...words,
    username: words.username && isAddress(words.username) ? words.username : null,
    portrait: me.portrait ?? (dark.print ? 'new' : null),
  }
  const missing = (['name', 'username', 'intro', 'disciplines', 'portrait'] as const).filter((key) => {
    const value = wished[key]
    if (key === 'name' && writing && isRefused(me, wished.name)) return true
    return typeof value === 'string' ? !value.trim() : !value?.length
  })
  const list = new Intl.ListFormat(lang, { type: 'conjunction' })

  // Pressed twice, it still hangs one portrait.
  const hanging = useRef<Promise<boolean>>(undefined)
  const keep = () =>
    (hanging.current ??= (async () => {
      if (!dark.print) return true
      setKeeping(true)
      setNotKept(false)
      try {
        setMe(await hang(me.id, dark.print.finished))
        dark.putAway()
        return true
      } catch {
        setNotKept(true)
        return false
      } finally {
        setKeeping(false)
        hanging.current = undefined
      }
    })())

  const look = () => void navigate('?look', { viewTransition: true })
  const lookAway = () => void navigate(-1)
  const send = async () => {
    setSending(true)
    setProblem(undefined)
    try {
      if ((await page.flush()) && (await keep())) {
        await ask('send_page')
        const sent = await member(me.id)
        if (params.has('look')) {
          setMe(sent)
          void navigate('/join', { replace: true, viewTransition: true })
        } else void soft(() => setMe(sent))
      }
    } catch (e) {
      setProblem(problemOf(e))
    }
    setSending(false)
  }
  const keepChanges = async () => {
    setSending(true)
    if ((await page.flush()) && (await keep())) void soft(() => setChanging(false))
    setSending(false)
  }

  // A new draft gets its id when it is saved first. It stays the same desk, so nobody is interrupted.
  const begun = useRef<string>(undefined)
  const desk = params.get('post')
  const seen = me.status === 'approved' && isOpen
  const works = my.works ?? []
  const person = portrait && asPerson({ ...wished, name: tidyName(words.name ?? '') || me.name }, portrait)
  const hung = works.filter((w) => w.published && !w.hidden)
  const shown = (list: typeof works) => list.flatMap((w) => asPost(w, me.username ?? '') ?? [])

  // Back from the desk, the page is where the work is.
  const done = !desk && !params.has('look') ? from?.done : undefined
  useEffect(() => {
    if (done !== undefined) document.getElementById('work')?.scrollIntoView()
  }, [done])

  if (desk && !writing && person) {
    if (desk !== 'new' && !my.works) return <Wait />
    const at = hung.findIndex((w) => w.id === desk)
    return (
      <PostDesk
        key={desk === begun.current ? 'new' : desk}
        me={me}
        person={person}
        work={works.find((w) => w.id === desk)}
        before={shown(hung.slice(0, Math.max(0, at)))}
        after={shown(hung.slice(at + 1))}
        onSaved={(id) => {
          if (desk === 'new' && begun.current !== id) {
            begun.current = id
            const { search } = window.location
            void navigate(search.replace('post=new', `post=${id}`), { replace: true, preventScrollReset: true })
          }
          void my.load()
        }}
        onDone={async (what) => {
          await my.load()
          begun.current = undefined
          void navigate('/join', { replace: true, viewTransition: true, state: { done: what } })
        }}
      />
    )
  }

  if (params.has('look') && person) {
    const posts = shown(hung)
    return (
      <>
        <Portfolio
          person={person}
          open={posts.find((p) => p.id === params.get('open'))}
          preview={{ posts, home: '?look', to: (p) => `?look&open=${p.id}` }}
        />
        <div className="notice">
          <p>{seen ? m.previewOpen : m.previewNote}</p>
          <button type="button" className={writing ? 'pill line' : 'pill'} onClick={lookAway}>
            {m.previewBack}
          </button>
          {writing && !missing.length && (
            <Doing busy={sending} type="button" className="pill" disabled={dark.busy} onClick={() => void send()}>
              {sending ? m.sending : m.send}
            </Doing>
          )}
        </div>
      </>
    )
  }

  const first = firstName(open ? words.name : me.name)
  const drop = {
    onDragOver: (e: DragEvent) => {
      if (!open) return
      e.preventDefault()
      setOver(true)
    },
    onDragLeave: () => setOver(false),
    onDrop: (e: DragEvent) => {
      setOver(false)
      if (!open) return
      e.preventDefault()
      const file = e.dataTransfer.files[0]
      if (file) void dark.choose(file)
    },
  }
  const state =
    me.status === 'draft'
      ? // The heading doesn't change while the name is being written.
        { title: m.hello(firstName(me.name)), body: m.helloBody }
      : me.status === 'approved'
        ? { title: m.approved.title(first), body: isOpen ? m.approved.open : m.approved.body }
        : me.status === 'returned'
          ? { title: m.returned.title, body: '' }
          : m[me.status]

  return (
    <>
    <section className={open ? 'room' : 'room at-rest'}>
      <header>
        <Rise as="h1" key={`${me.status}${lang}`}>
          {state.title}
        </Rise>
        {state.body && (
          <p className="lead up" ref={arrive}>
            {state.body}
          </p>
        )}
        {me.status === 'returned' && me.note && (
          <blockquote className="note up" ref={arrive}>
            <b>{m.returned.note}</b>
            <p>{me.note}</p>
          </blockquote>
        )}
        {me.status === 'returned' && !me.note && me.refusedName && (
          <blockquote className="note up" ref={arrive}>
            <b>{m.returned.note}</b>
            <p>{m.returned.name(me.refusedName)}</p>
          </blockquote>
        )}
      </header>
      <div className={over ? 'own over' : 'own'} {...drop}>
        <Frame
          portrait={portrait}
          name={tidyName(words.name ?? '')}
          disciplines={words.disciplines}
          checkmarks={me.checkmarks}
          published={hung}
          batch={me.status === 'approved' ? me.batch : null}
        >
          {open && <Mover room={dark} />}
        </Frame>
        {open && (
          <PortraitTools
            room={dark}
            has={!!me.portrait}
            keeping={keeping}
            failed={notKept}
            onKeep={() => void keep()}
          />
        )}
      </div>
      <div className="written">
        {open && <Fields me={me} page={page} />}
        <div className="finish">
          {open && missing.length > 0 && (
            <p className="help" aria-live="polite">
              {m.stillMissing(list.format(missing.map((key) => m.missing[key])))}
            </p>
          )}
          <div className="acts">
            {writing ? (
              <Doing
                busy={sending}
                type="button"
                className="pill"
                disabled={missing.length > 0 || dark.busy}
                onClick={() => void send()}
              >
                {sending ? m.sending : m.send}
              </Doing>
            ) : changing ? (
              <Doing
                busy={sending}
                type="button"
                className="pill"
                disabled={missing.length > 0 || dark.busy}
                onClick={() => void keepChanges()}
              >
                {sending ? m.saving : m.keepChanges}
              </Doing>
            ) : (
              <button type="button" className="pill" onClick={() => void soft(() => setChanging(true))}>
                {m.change}
              </button>
            )}
            <button type="button" className="pill line" disabled={!portrait} onClick={look}>
              {m.look}
            </button>
            {changing && !writing && (
              <button
                type="button"
                className="word"
                onClick={() =>
                  void soft(() => {
                    page.undo()
                    dark.putAway()
                    setChanging(false)
                  })
                }
              >
                {m.neverMind}
              </button>
            )}
            {open && (
              <span className="saving" role="status">
                {page.saving === 'saving' ? m.saving : page.saving === 'saved' ? m.saved : ''}
              </span>
            )}
          </div>
          {(problem || (page.saving === 'failed' && page.problem !== 'taken')) && (
            <p className="help wrong" role="alert">
              {problem ? m.problems[problem] : page.problem === 'unknown' ? m.notSaved : m.problems[page.problem!]}
            </p>
          )}
        </div>
        <div className="acts exits">
          {me.role !== 'contributor' && (
            <HereLink className="word" to="/door">
              {m.door}
            </HereLink>
          )}
          <button type="button" className="word" onClick={() => void page.flush().then(signOut)}>
            {m.signOut}
          </button>
        </div>
        <Leaving me={me} setMe={setMe} />
      </div>
    </section>
    <MyCertificates me={me} />
    {!writing && <MyWork me={me} my={my} proud={done === 'published'} done={done && [t.work.done[done], isOpen && (done === 'withdrawn' || done === 'deleted') && t.work.done.leaves].filter(Boolean).join(' ')} />}
    {me.status === 'approved' && my.works && <MyCheckmarks me={me} setMe={setMe} works={my.works} />}
    </>
  )
}

export default function Join() {
  const m = useLanguage().t.join
  const { visit, setMe, again } = useMe()
  if (visit.state === 'out') return <SignIn title={m.out.title} body={m.out.body} />
  if (visit.state === 'lost')
    return (
      <SmileRoom title={m.lost} body={m.lostBody}>
        <button type="button" className="pill up" ref={arrive} onClick={again}>
          {m.again}
        </button>
      </SmileRoom>
    )
  if (visit.state === 'looking') return <Wait />
  return <Room key={visit.me.id} me={visit.me} setMe={setMe} />
}
