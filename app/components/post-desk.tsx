import { Doing } from './doing'
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { disciplineName, onOffer } from '~/data/disciplines'
import type { Lang, PageOwner, Post } from '~/data/types'
import { ask, problemOf, type Member, type Problem } from '~/house'
import { asPost, commonNames, lacks, MOST_FILES, type Work } from '~/house/posts'
import { bring } from '~/house/film'
import { blank, usePost, type Attached, type Paste, type PostDraft } from '~/house/use-post'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { drive, framesOf, hasMoment, isDark, opens, whenLooked } from '~/lib/media'
import { stillOf } from '~/lib/media/still'
import { useOrder } from '~/lib/use-order'
import { Chips } from './chips'
import { Choices } from './choices'
import { ClientField } from './client-field'
import { CoverChooser } from './cover-chooser'
import { Sign } from './icons'
import { KitField } from './kit-field'
import { LineField } from './line-field'
import { MediaImage } from './media-image'
import { Portfolio } from './portfolio'
import { Rise } from './rise'

/** One file of the post. The first is large, because that is the one on the wall. */
function FileCard({
  f,
  at,
  of,
  onRemove,
  onCover,
}: {
  f: Attached
  at: number
  of: number
  onRemove: () => void
  /** Only for a video that stands for itself. */
  onCover?: () => void
}) {
  const { t } = useLanguage()
  const m = t.work.form
  const { file } = f
  const wrong = !f.asking && (!!f.problem || !file?.ready)
  return (
    <li className={wrong ? 'file closed' : 'file'} data-sort={f.id} data-asking={f.asking || undefined}>
      <div className="cover">
        {file?.ready && file.pictured ? (
          <MediaImage
            media={file.media}
            alt=""
            draggable={false}
            fallback={<span className="lost">{t.post.noPicture}</span>}
          />
        ) : (
          <span className="lost">{f.asking ? '' : file?.ready ? m.kinds[file.media.type] : ''}</span>
        )}
        {file?.ready && opens(file.media) && file.pictured && (
          <span className="moves-too" aria-hidden="true">
            <Sign of="play" />
          </span>
        )}
        <span className={f.asking ? 'asking on' : 'asking'} role="status">
          {f.asking && m.asking}
        </span>
      </div>
      {onCover && (
        <button type="button" className="pill cover-of" onClick={onCover} aria-label={m.film.choose}>
          {at ? m.film.short : m.film.choose}
        </button>
      )}
      {of > 1 && (
        <button type="button" className="orb grip" data-handle aria-label={m.move(at + 1)}>
          <Sign of="grip" />
        </button>
      )}
      <button type="button" className="orb drop" aria-label={m.remove} onClick={onRemove}>
        <Sign of="shut" />
      </button>
    </li>
  )
}

/** The pictures of the post, in the order in which visitors see them, and the line where links go. */
function Pile({ draft }: { draft: PostDraft }) {
  const { t } = useLanguage()
  const m = t.work.form
  const { files } = draft.words
  const [link, setLink] = useState('')
  const [wrong, setWrong] = useState<Paste>()
  const pile = useRef<HTMLDivElement>(null)

  const order = useOrder(
    files.map((f) => f.id),
    (ids) => draft.write(({ files }) => ({ files: ids.flatMap((id) => files.find((f) => f.id === id) ?? []) })),
  )
  const add = (text: string) => {
    if (!text.trim()) return
    order.remember()
    const problem = draft.paste(text)
    setWrong(problem)
    // What didn't fit stays, so it can be looked at.
    setLink(problem ? text : '')
  }
  const type = (text: string) => {
    setWrong(undefined)
    // Many letters at once were pasted, so there is nothing to wait for.
    if (text.length - link.length > 12) add(text)
    else setLink(text)
  }

  // The pile stays in sight while the words are written, also when it is taller than the screen.
  const [tall, setTall] = useState(0)
  useEffect(() => {
    const size = new ResizeObserver(([e]) => setTall(Math.round(e!.contentRect.height)))
    size.observe(pile.current!)
    return () => size.disconnect()
  }, [])

  const problem = !wrong
    ? draft.unfit
      ? t.join.problems.unfit
      : undefined
    : wrong.problem === 'full'
      ? m.full(MOST_FILES)
      : wrong.problem === 'twice'
        ? m.twice
        : t.driveTest.problems[wrong.problem]
  const first = files[0]
  const closed = files.filter((f) => !f.asking && !f.problem && f.file && !f.file.ready)
  const trouble = files.filter((f) => !f.asking && f.problem)
  const editable = files.find((f) => f.file?.ready && f.file.editable)
  const seen = files.flatMap((f) => (f.file?.ready ? [f.file.media] : []))
  const paired = files.length === 2 && seen.length === 2 && framesOf(seen).length === 1
  const dark = useSyncExternalStore(
    whenLooked,
    () => !!first?.file?.ready && first.file.pictured && !!isDark(first.file.media),
    () => false,
  )
  const bare = first?.file?.ready && !first.file.pictured && !first.asking

  const [choosing, setChoosing] = useState<string>()
  const film = files.find((f) => f.id === choosing)?.file?.media
  // The chosen pictures of a draft aren't with the site yet, so they are taken from the video again.
  const chosen = seen.filter((s) => s.moment !== undefined)
  const names = chosen.map(stillOf).join()
  const [brought, setBrought] = useState('')
  useEffect(() => {
    let gone = false
    void Promise.all(chosen.map(bring)).then(() => gone || setBrought(names))
    return () => {
      gone = true
    }
  }, [names])
  const away = useSyncExternalStore(
    whenLooked,
    () => chosen.some((s) => !hasMoment(s)),
    () => false,
  )
  return (
    <div className="own pile" ref={pile} style={{ '--tall': `${tall}px` } as CSSProperties}>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          add(link)
        }}
        onBlur={() => add(link)}
      >
        <LineField
          label={m.link}
          hint={m.linkHint(MOST_FILES)}
          problem={problem}
          value={link}
          onChange={type}
          plain
          autoComplete="off"
        />
      </form>
      {files.length > 0 && (
        <div className={order.lifted ? 'files sorting' : 'files'} ref={order.root} {...order.hands}>
          <ul>
            {files.map((f, i) => (
              <FileCard
                key={f.id}
                f={f}
                at={i}
                of={files.length}
                onRemove={() => {
                  order.remember()
                  draft.remove(f.id)
                }}
                onCover={
                  f.file?.ready && f.file.media.type === 'video' && !f.asking && !paired
                    ? () => setChoosing(f.id)
                    : undefined
                }
              />
            ))}
          </ul>
        </div>
      )}
      {files.length > 1 && <p className="quiet">{paired ? m.isCover : m.order}</p>}
      {dark && <p className="help">{m.dark}</p>}
      {away && brought === names && <p className="help">{m.film.later}</p>}
      {trouble[0] && (
        <p className="help wrong" role="alert">
          <span>
            {t.join.problems[trouble[0].problem!]}{' '}
            <button type="button" className="word" onClick={() => trouble.forEach(draft.again)}>
              {m.again}
            </button>
          </span>
        </p>
      )}
      {closed[0] && (
        <div className="note" role="alert">
          <b>{m.closed}</b>
          <p className="plain">{m.closedBody}</p>
          <ol>
            {m.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <div className="acts">
            <a
              className="pill line"
              href={drive.externalUrl(closed[0].file!.media)}
              target="_blank"
              rel="noreferrer"
            >
              {m.openFile}
            </a>
            <button type="button" className="pill" onClick={() => closed.forEach(draft.again)}>
              {m.again}
            </button>
          </div>
        </div>
      )}
      {bare && (
        <p className="help wrong">
          <span>
            {first.file!.media.type === 'video' ? m.noPicture : m.noCover}{' '}
            {first.file!.media.type === 'video' && (
              <button type="button" className="word" onClick={() => draft.again(first)}>
                {m.again}
              </button>
            )}
          </span>
        </p>
      )}
      {editable && <p className="help">{m.editable}</p>}
      {film && (
        <CoverChooser
          key={choosing}
          media={film}
          first={choosing === first!.id}
          onChoose={(moment) => draft.choose(choosing!, moment)}
          onClose={() => setChoosing(undefined)}
        />
      )}
    </div>
  )
}

/** Where one post is written, looked at and published. */
export function PostDesk({
  me,
  person,
  work,
  before,
  after,
  onSaved,
  onDone,
}: {
  me: Member
  person: PageOwner
  work: Work | undefined
  /** What already hangs on the wall around this one. */
  before: readonly Post[]
  after: readonly Post[]
  onSaved: (id: string) => void
  onDone: (what: 'published' | 'saved' | 'withdrawn' | 'deleted' | '') => Promise<void>
}) {
  const { lang, t } = useLanguage()
  const m = t.work.form
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const draft = usePost(work, blank(me.introLang, me.disciplines), onSaved)
  const { words, write } = draft
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem>()
  const [asked, setAsked] = useState<'delete' | 'leave'>()
  const [common, setCommon] = useState<Awaited<ReturnType<typeof commonNames>>>({ gear: [], software: [], client: [] })
  useEffect(() => void commonNames().then(setCommon, () => {}), [])

  const up = !!work?.published
  const lack = lacks(draft.work)
  const inside = me.status === 'approved' || me.status === 'offline'
  const ready = !lack.length && !draft.waiting && !draft.unsure
  const list = new Intl.ListFormat(lang, { type: 'conjunction' })
  const failed = problem ?? (draft.saving === 'failed' ? draft.problem : undefined)

  const run = async (what: () => Promise<Parameters<typeof onDone>[0] | undefined>) => {
    setBusy(true)
    setProblem(undefined)
    try {
      const done = await what()
      if (done !== undefined) return await onDone(done)
    } catch (e) {
      setProblem(problemOf(e))
    }
    setBusy(false)
  }
  const publish = () =>
    void run(async () => {
      if (!(await draft.flush())) return undefined
      await ask('publish_post', { which: draft.id()! })
      return 'published'
    })
  const keep = () => void run(async () => ((await draft.flush()) ? 'saved' : undefined))
  const leave = () => {
    if (up && draft.changed) return setAsked('leave')
    void run(async () => ((await draft.flush()) || up ? '' : undefined))
  }

  // ---------- As visitors will see it ----------

  const post = asPost(draft.work, person.username)
  if (params.has('look') && post) {
    const here = `?post=${params.get('post')}&look`
    const posts = [...before, post, ...after]
    const back = () => void navigate(-1)
    const go = up ? (
      <Doing busy={busy} type="button" className="pill" disabled={!ready || !draft.changed} onClick={keep}>
        {busy ? t.join.saving : m.save}
      </Doing>
    ) : (
      inside && (
        <Doing busy={busy} type="button" className="pill" disabled={!ready} onClick={publish}>
          {busy ? m.publishing : m.publish}
        </Doing>
      )
    )
    return (
      <>
        <Portfolio
          person={person}
          open={posts.find((p) => p.id === params.get('open'))}
          preview={{ posts, home: here, to: (p) => `${here}&open=${p.id}`, action: go || <span /> }}
        />
        <div className="notice">
          <p>{up ? t.work.previewPublished : t.work.preview}</p>
          <button type="button" className="pill line" onClick={back}>
            {t.work.previewBack}
          </button>
          {go}
        </div>
      </>
    )
  }

  const all = onOffer(words.disciplines)
  const own = all.filter((d) => me.disciplines.includes(d.id))
  const kinds = [...own, ...all.filter((d) => !own.includes(d))]
  return (
    <section className="room bench">
      <header>
        <button type="button" className="backto up" ref={arrive} onClick={leave}>
          <Sign of="back" />
          {m.done}
        </button>
        <Rise as="h1">{up ? m.change : m.title}</Rise>
      </header>
      <Pile draft={draft} />
      <div className="written">
        <Choices
          label={m.kind}
          hint={m.kindHint}
          choices={kinds.map((d) => ({ value: d.id, label: disciplineName(d.id, lang) }))}
          value={words.disciplines}
          onChange={(disciplines) => write({ disciplines })}
        />
        <KitField label={m.gear} hint={m.gearHint} value={words.gear} common={common.gear} onChange={(gear) => write({ gear })} />
        <KitField
          label={m.software}
          hint={m.softwareHint}
          value={words.software}
          common={common.software}
          onChange={(software) => write({ software })}
        />
        <ClientField
          label={m.client}
          hint={m.clientHint}
          value={words.client}
          common={common.client}
          onChange={(client) => write({ client })}
        />
        <LineField
          label={m.story}
          hint={m.storyHint}
          value={words.caption}
          max={600}
          left={t.join.left}
          long
          lang={words.lang}
          onChange={(caption) => write({ caption })}
        />
        <div className={words.caption.trim() ? 'fold open' : 'fold'} inert={!words.caption.trim()}>
          <div>
            <div className="many">
              <p className="legend" aria-hidden="true">
                {m.storyLang}
              </p>
              <Chips
                name="story-lang"
                label={m.storyLang}
                choices={[
                  { value: 'id', label: <bdi lang="id">Bahasa Indonesia</bdi> },
                  { value: 'en', label: <bdi lang="en">English</bdi> },
                ]}
                value={words.lang}
                onChange={(next) => write({ lang: next as Lang })}
              />
            </div>
          </div>
        </div>
        <div className="finish">
          <p className="help" aria-live="polite">
            {!inside ? t.work.wait : lack.length > 0 && t.work.toGo(list.format(lack.map((l) => t.work.lacks[l])))}
          </p>
          <div className="acts">
            {up ? (
              <Doing busy={busy} type="button" className="pill" disabled={!ready || !draft.changed} onClick={keep}>
                {busy ? t.join.saving : m.save}
              </Doing>
            ) : (
              inside && (
                <Doing busy={busy} type="button" className="pill" disabled={!ready} onClick={publish}>
                  {busy ? m.publishing : m.publish}
                </Doing>
              )
            )}
            <button
              type="button"
              className="pill line"
              disabled={!post}
              onClick={() => {
                if (!up) void draft.flush()
                void navigate(`?post=${params.get('post')}&look&open=${post!.id}`, { viewTransition: true })
              }}
            >
              {m.look}
            </button>
            <span className="saving" role="status">
              {up ? '' : draft.saving === 'saving' ? t.join.saving : draft.saving === 'saved' ? t.join.saved : ''}
            </span>
          </div>
          {failed && (
            <p className="help wrong" role="alert">
              {failed === 'unknown' && !problem ? t.join.notSaved : t.join.problems[failed]}
            </p>
          )}
          <div className={asked === 'leave' ? 'fold open' : 'fold'} inert={asked !== 'leave'}>
            <div>
              <p>{m.leave}</p>
              <div className="acts">
                <Doing busy={busy} type="button" className="pill" disabled={!ready} onClick={keep}>
                  {m.save}
                </Doing>
                <button type="button" className="pill line" onClick={() => void onDone('')}>
                  {m.leaveYes}
                </button>
              </div>
            </div>
          </div>
        </div>
        {(work || draft.id()) && (
          <div className="leaving">
            <div className="acts">
              {up && (
                <Doing
                  busy={busy}
                  type="button"
                  className="word"
                  onClick={() =>
                    void run(async () => {
                      await ask('withdraw_post', { which: work!.id })
                      return 'withdrawn'
                    })
                  }
                >
                  {m.withdraw}
                </Doing>
              )}
              <button
                type="button"
                className="word"
                aria-expanded={asked === 'delete'}
                onClick={() => setAsked(asked === 'delete' ? undefined : 'delete')}
              >
                {m.delete}
              </button>
            </div>
            <div className={asked === 'delete' ? 'fold open' : 'fold'} inert={asked !== 'delete'}>
              <div>
                <p>{m.sure}</p>
                <div className="acts">
                  <button type="button" className="pill" onClick={() => setAsked(undefined)}>
                    {m.no}
                  </button>
                  <Doing
                    busy={busy}
                    type="button"
                    className="pill line"
                    onClick={() =>
                      void run(async () => {
                        await draft.stop()
                        await ask('delete_post', { which: draft.id()! })
                        return 'deleted'
                      })
                    }
                  >
                    {m.yes}
                  </Doing>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
