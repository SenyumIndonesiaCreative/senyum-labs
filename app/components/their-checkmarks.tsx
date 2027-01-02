import { Doing } from './doing'
import { useEffect, useState } from 'react'
import { disciplineName, disciplineNames, disciplines } from '~/data/disciplines'
import { batchFrom } from '~/data/rows'
import { ask, historyOf, mayDecide, type Happened, type Member, type Role } from '~/house'
import type { Work } from '~/house/posts'
import { useAsk } from '~/house/use-ask'
import { usePortrait } from '~/house/use-me'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { Choices } from './choices'
import { HereLink } from './here-link'
import { Tick } from './icons'
import { LineField } from './line-field'
import { MediaImage } from './media-image'
import { Trouble } from './trouble'

/** What of someone's work a visitor sees in one discipline. */
const inDiscipline = (works: readonly Work[] | undefined, discipline: string) =>
  works?.filter((w) => !w.hidden && w.disciplines.includes(discipline))

/** Small pictures of someone's work. Each opens the post. */
function Covers({ who, works }: { who: Member; works?: readonly Work[] }) {
  const { lang } = useLanguage()
  return (
    <ul className="covers">
      {works?.map((w) => (
        <li key={w.id}>
          <HereLink className="cover" to={`/door?look=${who.id}&open=${w.address}`}>
            {w.files[0] && <MediaImage media={w.files[0].media} alt="" draggable={false} fallback={<span />} />}
            <span className="vh">{w.client || w.caption || disciplineNames(w.disciplines, lang)}</span>
          </HereLink>
        </li>
      ))}
    </ul>
  )
}

/** Someone asks for a checkmark: their work in that discipline, and the answer. */
export function Asking({
  who,
  discipline,
  works,
  onDone,
}: {
  who: Member
  discipline: string
  /** Everything on their wall, once it is here. */
  works?: readonly Work[]
  onDone: () => Promise<void>
}) {
  const { lang, t } = useLanguage()
  const m = t.door
  const portrait = usePortrait(who)
  const [words, setWords] = useState('')
  const { busy, problem, run } = useAsk(onDone)
  const shown = inDiscipline(works, discipline)
  const answer = (yes: boolean) =>
    void run(() => ask('answer_checkmark', { whose: who.id, in_discipline: discipline, yes, words }))
  return (
    <article className="wish up" ref={arrive} data-person={who.id} data-discipline={discipline}>
      <header>
        <span className="face">{portrait && <img src={portrait.photo} alt="" draggable={false} />}</span>
        <h3>
          {who.name}
          <span>{disciplineName(discipline, lang)}</span>
        </h3>
        <HereLink className="word" to={`/door?look=${who.id}`}>
          {m.seePage}
        </HereLink>
      </header>
      {shown && !shown.length && <p className="help">{m.noWorkHere}</p>}
      <Covers who={who} works={shown} />
      <LineField label={m.fewWords} hint={m.fewWordsHint} value={words} max={500} long onChange={setWords} />
      <div className="acts">
        <Doing busy={busy} type="button" className="pill" disabled={!shown?.length} onClick={() => answer(true)}>
          {m.giveCheckmark}
        </Doing>
        <Doing busy={busy} type="button" className="pill line" disabled={!words.trim()} onClick={() => answer(false)}>
          {m.notYet}
        </Doing>
      </div>
      <Trouble problem={problem} />
    </article>
  )
}

/** Which disciplines a reviewer looks after. Only admins change it. */
export function LooksAfter({ who, me, onDone }: { who: Member; me: Member; onDone: () => Promise<void> }) {
  const { lang, t } = useLanguage()
  const m = t.door
  // Until someone picks others here, it shows what is saved.
  const [picked, setPicked] = useState<string[]>()
  const { busy, problem, run } = useAsk(async () => {
    await onDone()
    setPicked(undefined)
  })
  const value = picked ?? who.looksAfter
  const same = value.length === who.looksAfter.length && value.every((d) => who.looksAfter.includes(d))
  if (me.role !== 'admin')
    return (
      <p className="help">
        {m.looksAfter}: {who.looksAfter.length ? disciplineNames(who.looksAfter, lang) : m.nothingYet}
      </p>
    )
  return (
    <div>
      <Choices
        label={m.looksAfter}
        hint={m.looksAfterHint}
        choices={disciplines.map((d) => ({ value: d.id, label: d.name[lang] }))}
        value={value}
        onChange={setPicked}
      />
      <div className="acts">
        <Doing
          busy={busy}
          type="button"
          className="pill"
          disabled={same}
          onClick={() => void run(() => ask('set_looks_after', { whose: who.id, in_disciplines: value }))}
        >
          {m.saveLooksAfter}
        </Doing>
      </div>
      <Trouble problem={problem} />
    </div>
  )
}

/** The checkmarks someone has, taking one back with a word on why, and giving one without being asked. */
export function TheirCheckmarks({
  who,
  me,
  works,
  onDone,
}: {
  who: Member
  me: Member
  /** Everything on their wall, once it is here. */
  works?: readonly Work[]
  onDone: () => Promise<void>
}) {
  const { lang, t } = useLanguage()
  const m = t.door
  const [chosen, setChosen] = useState<string>()
  const [words, setWords] = useState('')
  const { busy, problem, run } = useAsk(onDone)
  const mayGive =
    who.status === 'approved' ? who.disciplines.filter((d) => !who.checkmarks.includes(d) && mayDecide(me, who, d)) : []
  const ready = mayGive.filter((d) => inDiscipline(works, d)?.length)
  const taking = who.checkmarks.find((d) => d === chosen)
  const giving = ready.find((d) => d === chosen)
  const choose = (d: string) => {
    setChosen(d === chosen ? undefined : d)
    setWords('')
  }
  const decide = (what: 'give_checkmark' | 'take_checkmark') =>
    void run(async () => {
      await ask(what, { whose: who.id, in_discipline: chosen!, words })
      setChosen(undefined)
      setWords('')
    })
  return (
    <>
      {who.checkmarks.length > 0 && (
        <div className="given">
          <p className="legend">{t.checkmarks.title}</p>
          <ul>
            {who.checkmarks.map((d) => (
              <li key={d}>
                <button
                  type="button"
                  className="pill line"
                  aria-pressed={d === chosen}
                  disabled={!mayDecide(me, who, d)}
                  onClick={() => choose(d)}
                >
                  {disciplineName(d, lang)}
                  <Tick of={d} />
                </button>
              </li>
            ))}
          </ul>
          <div className={taking ? 'fold open' : 'fold'} inert={!taking}>
            <div>
              <LineField label={m.whyHide} hint={m.whyTakeHint} value={words} max={500} long onChange={setWords} />
              <Doing
                busy={busy}
                type="button"
                className="pill"
                disabled={!taking || !words.trim()}
                onClick={() => decide('take_checkmark')}
              >
                {m.takeCheckmark}
              </Doing>
            </div>
          </div>
        </div>
      )}
      {works && mayGive.length > 0 && (
        <div className="given">
          <p className="legend">{m.giveOne}</p>
          <p className="help">{m.giveOneHint}</p>
          {ready.length > 0 && (
            <ul>
              {ready.map((d) => (
                <li key={d}>
                  <button type="button" className="pill line" aria-pressed={d === chosen} onClick={() => choose(d)}>
                    {disciplineName(d, lang)}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className={giving ? 'fold open' : 'fold'} inert={!giving}>
            <div>
              <Covers who={who} works={giving ? inDiscipline(works, giving) : []} />
              <LineField label={m.fewWords} hint={m.whyTakeHint} value={words} max={500} long onChange={setWords} />
              <Doing
                busy={busy}
                type="button"
                className="pill"
                disabled={!giving}
                onClick={() => decide('give_checkmark')}
              >
                {m.giveCheckmark}
              </Doing>
            </div>
          </div>
        </div>
      )}
      <Trouble problem={problem} />
    </>
  )
}

/** What people only do for themselves, so nobody has to be named. */
const mine = new Set(['sent', 'checkmark asked'])

/** Everything that was decided about someone, the newest first. */
export function History({ who, all }: { who: Member; all: readonly Member[] }) {
  const { lang, t } = useLanguage()
  const m = t.door
  const [open, setOpen] = useState(false)
  const [list, setList] = useState<Happened[]>()
  // Asked again when something about them changes, but only while someone reads it.
  useEffect(() => {
    if (!open) return
    let gone = false
    historyOf(who.id).then(
      (found) => !gone && setList(found),
      () => {},
    )
    return () => {
      gone = true
    }
  }, [open, who])

  const when = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric' })
  /** What the detail says, when it is one of our own words. Everything else was written by someone. */
  const about = (it: Happened) => {
    if (it.discipline) return disciplineName(it.discipline, lang)
    if (it.what === 'role') return m.roles[it.detail as Role]
    if (it.what === 'looks after') return it.detail ? disciplineNames(it.detail.split(','), lang) : m.nothingYet
    if ((it.what === 'batch' || it.what === 'approved') && it.detail) {
      const batch = batchFrom(it.detail)
      return typeof batch === 'number' ? t.people.batch(batch) : t.people.kin[batch]
    }
    return undefined
  }
  const quoted = (it: Happened) =>
    it.discipline || it.what === 'returned' || it.what === 'name refused' || it.what === 'post hidden' ? it.detail : undefined
  return (
    <div className="past">
      <button type="button" className="word" aria-expanded={open} onClick={() => setOpen(!open)}>
        {m.history}
      </button>
      <div className={open && list ? 'fold open' : 'fold'} inert={!open}>
        <div>
          {list?.length === 0 && <p className="help">{m.noHistory}</p>}
          <ol>
            {list?.map((it) => {
              const extra = about(it)
              const words = quoted(it)
              const by = all.find((p) => p.id === it.actor)
              return (
                <li key={it.id}>
                  <p>
                    {m.happened[it.what as keyof typeof m.happened] ?? it.what}
                    {extra && `: ${extra}`}
                  </p>
                  {words && <blockquote>{words}</blockquote>}
                  <p className="quiet">
                    <time dateTime={it.at}>{when.format(new Date(it.at))}</time>
                    {!mine.has(it.what) && `, ${it.actor ? (by?.name ?? m.noName) : m.someoneGone}`}
                  </p>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </div>
  )
}
