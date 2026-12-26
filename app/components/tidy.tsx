import { useCallback, useEffect, useState } from 'react'
import type { Discipline } from '~/data/types'
import { ask, problemOf, type Member, type Problem } from '~/house'
import {
  KINDS,
  mostUsed,
  readDisciplines,
  spellingsOf,
  whatWasTidied,
  willChange,
  type Kind,
  type Spelling,
  type Tidied,
} from '~/house/lists'
import { useAsk } from '~/house/use-ask'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { Chips } from './chips'
import { Choices } from './choices'
import { HereLink } from './here-link'
import { Sign } from './icons'
import { LineField } from './line-field'
import { Rise } from './rise'
import { Trouble } from './trouble'

/** The four names of a discipline. Without `it`, a new one. */
function Names({ it, onDone }: { it?: Discipline; onDone: () => Promise<void> }) {
  const m = useLanguage().t.tidy
  const saved = { en: it?.name.en ?? '', id: it?.name.id ?? '', shortEn: it?.short?.en ?? '', shortId: it?.short?.id ?? '' }
  const [words, setWords] = useState(saved)
  const { busy, problem, run } = useAsk(onDone)
  const write = (key: keyof typeof words) => (text: string) => setWords((w) => ({ ...w, [key]: text }))
  const same = (Object.keys(saved) as (keyof typeof saved)[]).every((key) => words[key].trim() === saved[key])
  const names = { in_en: words.en, in_id: words.id, in_short_en: words.shortEn, in_short_id: words.shortId }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void run(() => (it ? ask('rename_discipline', { which: it.id, ...names }) : ask('add_discipline', names)))
      }}
    >
      <div className="pairs">
        <LineField label={m.inEnglish} value={words.en} max={40} onChange={write('en')} />
        <LineField label={m.inIndonesian} value={words.id} max={40} onChange={write('id')} />
        <LineField label={m.shortEnglish} hint={m.shortHint} value={words.shortEn} max={14} onChange={write('shortEn')} />
        <LineField label={m.shortIndonesian} value={words.shortId} max={14} onChange={write('shortId')} />
      </div>
      <div className="acts">
        <button type="submit" className="pill" disabled={busy || same || !words.en.trim() || !words.id.trim()}>
          {it ? m.saveNames : m.add}
        </button>
      </div>
      <Trouble problem={problem} />
    </form>
  )
}

/** One discipline. It unfolds into its names, and whether people can choose it. */
function OneDiscipline({ it, onDone }: { it: Discipline; onDone: () => Promise<void> }) {
  const { lang, t } = useLanguage()
  const m = t.tidy
  const [open, setOpen] = useState(false)
  const { busy, problem, run } = useAsk(onDone)
  return (
    <li className={open ? 'someone faceless open' : 'someone faceless'} data-discipline={it.id}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="called">{it.name[lang]}</span>
        <span className="now">{it.retired ? m.notOffered : ''}</span>
        <Sign of="down" />
      </button>
      <div className={open ? 'fold open' : 'fold'} inert={!open}>
        <div>
          {/* Starts again from what is saved. */}
          <Names key={JSON.stringify([it.name, it.short])} it={it} onDone={onDone} />
          <p className="help">{it.retired ? m.offerHint : m.stopHint}</p>
          <button
            type="button"
            className="pill line"
            disabled={busy}
            onClick={() => void run(() => ask('offer_discipline', { which: it.id, yes: !!it.retired }))}
          >
            {it.retired ? m.offer : m.stop}
          </button>
          <Trouble problem={problem} />
        </div>
      </div>
    </li>
  )
}

/** How gear, software and clients are written, and making two spellings one. */
function Spellings({ onDone }: { onDone: () => Promise<void> }) {
  const m = useLanguage().t.tidy
  const [kind, setKind] = useState<Kind>('gear')
  const [found, setFound] = useState<Partial<Record<Kind, Spelling[]>>>({})
  const [picked, setPicked] = useState<string[]>([])
  // Until someone writes another name, it is the one that most posts have.
  const [written, setWritten] = useState<string>()
  const [query, setQuery] = useState('')
  const [lost, setLost] = useState<Problem>()

  const load = useCallback(async () => {
    const list = await spellingsOf(kind)
    setFound((f) => ({ ...f, [kind]: list }))
  }, [kind])
  useEffect(() => {
    load().then(
      () => setLost(undefined),
      (e) => setLost(problemOf(e)),
    )
  }, [load])
  const letGo = () => {
    setPicked([])
    setWritten(undefined)
  }
  const { busy, problem, run } = useAsk(async () => {
    letGo()
    await Promise.all([load(), onDone()])
  })

  const all = found[kind]
  const chosen = all?.filter((s) => picked.includes(s.name)) ?? []
  const into = written ?? mostUsed(chosen)?.name ?? ''
  const n = willChange(chosen, into.trim())
  const hushed = chosen.length > 0 && chosen.every((s) => !s.suggested)
  const looked = query.trim().toLowerCase()
  // What is chosen stays in sight, also while looking for its other spelling.
  const shown = all?.filter((s) => picked.includes(s.name) || s.name.toLowerCase().includes(looked))
  return (
    <div className="folk spellings">
      <div className="top">
        <Rise as="h2">{m.names}</Rise>
        <LineField label={m.find} value={query} onChange={setQuery} plain />
      </div>
      <p className="lead up" ref={arrive}>
        {m.namesLead}
      </p>
      <Chips
        name="kind"
        label={m.names}
        choices={KINDS.map((k) => ({ value: k, label: m.kinds[k] }))}
        value={kind}
        onChange={(next) => {
          letGo()
          setQuery('')
          setKind(next as Kind)
        }}
      />
      <Trouble problem={lost} />
      {shown && !shown.length && <p className="help">{all!.length ? m.noneFound : m.noNames}</p>}
      {shown && shown.length > 0 && (
        <Choices
          key={kind}
          label={m.pick}
          choices={shown.map((s) => ({
            value: s.name,
            label: (
              <>
                {s.name}
                <small>
                  {m.posts(s.posts.length)}
                  {!s.suggested && kind !== 'client' && `, ${m.hushed}`}
                </small>
              </>
            ),
          }))}
          value={picked}
          onChange={setPicked}
        />
      )}
      <div className={chosen.length ? 'fold open' : 'fold'} inert={!chosen.length}>
        <div>
          <LineField label={m.into} value={into} max={kind === 'client' ? 80 : 60} plain onChange={setWritten} />
          <p className="help" role="status">
            {n > 0 && into.trim() ? m.willChange(n, into.trim()) : m.pickMore}
          </p>
          <div className="acts">
            <button
              type="button"
              className="pill"
              disabled={busy || !n || !into.trim()}
              onClick={() => void run(() => ask('join_names', { in_kind: kind, in_names: picked, into_name: into }))}
            >
              {n > 0 && into.trim() ? m.change(n) : m.changeNone}
            </button>
            {kind !== 'client' && (
              <button
                type="button"
                className="pill line"
                disabled={busy}
                onClick={() => void run(() => ask('suggest_names', { in_kind: kind, in_names: picked, yes: hushed }))}
              >
                {hushed ? m.suggest : m.hush}
              </button>
            )}
          </div>
          {kind !== 'client' && <p className="help">{hushed ? m.suggestHint : m.hushHint}</p>}
        </div>
      </div>
      <Trouble problem={problem} />
    </div>
  )
}

/** What was tidied before, and by whom. */
function Before({ list, all }: { list: readonly Tidied[]; all: readonly Member[] }) {
  const { lang, t } = useLanguage()
  const m = t.tidy
  const [open, setOpen] = useState(false)
  const when = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric' })
  const names = new Intl.ListFormat(lang, { type: 'conjunction' })
  const say = ({ kind, before, after }: Tidied) => {
    // A discipline has one name in each language, and here only this one matters.
    const mine = (list: string[]) =>
      kind === 'discipline' ? list.slice(lang === 'en' ? 0 : 1).slice(0, 1) : list
    const [from, to] = [mine(before), mine(after)].map((list) => names.format(list.map((n) => `“${n}”`)))
    return from && to && from !== to ? m.became(from, to) : to || from
  }
  return (
    <div className="past">
      <button type="button" className="word" aria-expanded={open} onClick={() => setOpen(!open)}>
        {t.door.history}
      </button>
      <div className={open ? 'fold open' : 'fold'} inert={!open}>
        <div>
          {!list.length && <p className="help">{t.door.noHistory}</p>}
          <ol>
            {list.map((it) => (
              <li key={it.id}>
                <p>
                  {it.kind === 'discipline' ? m.disciplines : m.kinds[it.kind]}, {m.happened[it.what]}: {say(it)}
                </p>
                <p className="quiet">
                  <time dateTime={it.at}>{when.format(new Date(it.at))}</time>,{' '}
                  {it.actor ? (all.find((p) => p.id === it.actor)?.name ?? t.door.noName) : t.door.someoneGone}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  )
}

/** Where reviewers and admins keep the lists tidy. The database asks again who they are. */
export function Tidy({ all }: { all: readonly Member[] }) {
  const { t } = useLanguage()
  const m = t.tidy
  const [list, setList] = useState<Discipline[]>()
  const [past, setPast] = useState<Tidied[]>([])
  const [problem, setProblem] = useState<Problem>()
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(0)
  const load = useCallback(async () => {
    const [disciplines, before] = await Promise.all([readDisciplines(), whatWasTidied()])
    setList(disciplines)
    setPast(before)
  }, [])
  useEffect(() => void load().catch((e) => setProblem(problemOf(e))), [load])
  return (
    <section className="hall">
      <header>
        <HereLink className="backto up" ref={arrive} to="/door">
          <Sign of="back" />
          {t.door.previewBack}
        </HereLink>
        <Rise as="h1">{m.title}</Rise>
        <p className="lead up" ref={arrive}>
          {m.lead}
        </p>
        <Trouble problem={problem} />
      </header>
      {list && (
        <div className="folk">
          <div className="top">
            <Rise as="h2">{m.disciplines}</Rise>
            <button type="button" className="pill line" aria-expanded={adding} onClick={() => setAdding(!adding)}>
              {m.addOne}
            </button>
          </div>
          <div className={adding ? 'fold open' : 'fold'} inert={!adding}>
            <div>
              <Names
                key={added}
                onDone={async () => {
                  await load()
                  setAdding(false)
                  setAdded((n) => n + 1)
                }}
              />
            </div>
          </div>
          <ul>
            {list.map((it) => (
              <OneDiscipline key={it.id} it={it} onDone={load} />
            ))}
          </ul>
        </div>
      )}
      <Spellings onDone={load} />
      <Before list={past} all={all} />
    </section>
  )
}
