import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { disciplineName } from '~/data/disciplines'
import type { PageOwner, Post } from '~/data/types'
import { useLanguage } from '~/i18n'
import { arrive, awakening, isAwake } from '~/lib/arrive'
import { soft } from '~/lib/motion'
import { portfolioTabs, publishedPosts } from '~/lib/portfolio'
import { Chips } from './chips'
import { HereLink } from './here-link'
import { Sign, Tick } from './icons'
import { PersonPortrait } from './person-portrait'
import { takeLift } from './portrait'
import { PostWindow } from './post-window'
import { Rise } from './rise'
import type { FromWall } from './tile'
import { Wall } from './wall'

/** A page that visitors can't open yet, or not like this. */
export interface Preview {
  posts: readonly Post[]
  /** The address of the preview itself, and of a post in it. */
  home: string
  to: (post: Post) => string
  /** The way back leads to the form. */
  onBack: () => void
  /** What can be done with the open post. */
  action?: ReactNode
}

/** One person: the portrait stays on the left, all of their work hangs on the right. */
export function Portfolio({
  person,
  open,
  preview,
}: {
  person: PageOwner
  open?: Post
  preview?: Preview
}) {
  const { lang, t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const side = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState('')
  const [lift] = useState(takeLift)

  const posts = preview?.posts ?? publishedPosts(person.username)
  const tabs = portfolioTabs(posts)
  const shown = tab ? posts.filter((p) => p.discipline === tab) : posts
  const [firstName = person.name, ...restOfName] = person.name.split(' ')

  // The window outlives its address for a moment, so the picture can fly back to the wall.
  const [last, setLast] = useState(open)
  if (open && open !== last) setLast(open)
  // On a direct link to a post, the page arrives first and then opens it.
  const [settled, setSettled] = useState(isAwake)
  useEffect(() => {
    let gone = false
    void awakening.then(() => setTimeout(() => !gone && setSettled(true), 650))
    return () => {
      gone = true
    }
  }, [])

  const home = preview?.home ?? `/people/${person.username}`
  const to = preview?.to ?? ((post: Post) => `${home}/${post.id}`)
  const close = () => {
    if ((location.state as FromWall | null)?.fromWall) void navigate(-1)
    else void navigate(home, { replace: true, preventScrollReset: true })
  }
  // Back to the same spot in the crowd, with the same filter, if that is where the visitor came from.
  const back = (e: MouseEvent) => {
    if (preview) {
      e.preventDefault()
      return preview.onBack()
    }
    if (!(location.state as { fromCrowd?: true } | null)?.fromCrowd) return
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    void navigate(-1)
  }
  const label = (id: string) => (
    <>
      {disciplineName(id, lang)}
      {person.disciplines.some((d) => d.id === id && d.verified) && <Tick />}
    </>
  )

  // Named only while the tab changes, so each picture travels to its new place.
  const choose = async (next: string) => {
    const tiles = () => document.querySelectorAll<HTMLElement>('.tile')
    const name = (on: boolean) =>
      tiles().forEach((el) => {
        el.style.viewTransitionName = on ? `post-${el.dataset.post}` : ''
        el.style.setProperty('view-transition-class', on ? 'tile' : '')
        el.classList.add('in')
      })
    name(true)
    await soft(
      () => setTab(next),
      () => name(true),
    )
    name(false)
  }

  return (
    <section className="desk">
      <PersonPortrait person={person} side={side} from={lift} />
      <div className="id" ref={side}>
        <HereLink className="backto up" ref={arrive} to="/#people" onClick={back}>
          <Sign of="back" />
          {t.person.back}
        </HereLink>
        <Rise as="h1">
          {firstName} <br />
          {restOfName.join(' ')}
        </Rise>
        <p className="intro up" ref={arrive} lang={person.introLang}>
          {person.intro}
        </p>
        <div className={tabs.length > 1 ? 'work-kinds up' : 'work-kinds single up'} ref={arrive}>
          {tabs.length > 1 ? (
            <Chips
              name="work"
              label={t.person.wall(firstName)}
              choices={[{ value: '', label: t.person.all }, ...tabs.map((id) => ({ value: id, label: label(id) }))]}
              value={tab}
              onChange={(next) => void choose(next)}
            />
          ) : (
            tabs[0] && <div className="chips only-one">{label(tabs[0])}</div>
          )}
        </div>
      </div>
      {posts.length ? (
        <Wall posts={shown} to={to} label={t.person.wall(firstName)} late={lift ? 420 : 0} />
      ) : (
        <div className="wall bare">
          <h2>{t.person.nothing}</h2>
          <p>{t.person.nothingBody(firstName)}</p>
        </div>
      )}
      {last && settled && (
        <PostWindow
          person={person}
          post={last}
          posts={shown}
          closing={!open}
          onTurn={(next) =>
            void navigate(to(next), { replace: true, preventScrollReset: true, state: location.state })
          }
          onClose={close}
          action={preview?.action}
          onGone={() => setLast(undefined)}
        />
      )}
    </section>
  )
}
