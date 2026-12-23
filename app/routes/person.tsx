import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Chips } from '~/components/chips'
import { HereLink } from '~/components/here-link'
import { Sign, Tick } from '~/components/icons'
import { PersonPortrait } from '~/components/person-portrait'
import { PostWindow } from '~/components/post-window'
import type { FromWall } from '~/components/tile'
import { Wall } from '~/components/wall'
import { disciplineName } from '~/data/disciplines'
import { findPerson } from '~/data/people'
import type { Person, Post } from '~/data/types'
import { useLanguage } from '~/i18n'
import { pageMeta } from '~/lib/meta'
import { soft } from '~/lib/motion'
import { portfolioTabs, publishedPosts } from '~/lib/portfolio'
import type { Route } from './+types/person'
import NotFound from './not-found'

export const meta = ({ params }: Route.MetaArgs) => {
  const person = findPerson(params.username)
  if (!person) return [{ title: 'Senyum Labs' }]
  const home = `/people/${person.username}`
  const post = publishedPosts(person.username).find((p) => p.id === params.post)
  return post
    ? pageMeta({
        title: [person.name, post.client].filter(Boolean).join(', '),
        description: post.caption,
        path: `${home}/${post.id}`,
      })
    : pageMeta({ title: person.name, description: person.intro, path: home })
}

/** One person: the portrait stays on the left, all of their work hangs on the right. */
function Portfolio({ person, open }: { person: Person; open?: Post }) {
  const { lang, t } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const side = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState('')

  const posts = publishedPosts(person.username)
  const tabs = portfolioTabs(posts)
  const shown = tab ? posts.filter((p) => p.discipline === tab) : posts
  const [firstName = person.name, ...restOfName] = person.name.split(' ')

  // The window outlives its address for a moment, so the picture can fly back to the wall.
  const [last, setLast] = useState(open)
  if (open && open !== last) setLast(open)

  const home = `/people/${person.username}`
  const close = () => {
    if ((location.state as FromWall | null)?.fromWall) void navigate(-1)
    else void navigate(home, { replace: true, preventScrollReset: true })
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
      tiles().forEach((el) => (el.style.viewTransitionName = on ? `post-${el.dataset.post}` : ''))
    name(true)
    await soft(
      () => setTab(next),
      () => name(true),
    )
    name(false)
  }

  return (
    <section className="desk">
      <PersonPortrait person={person} side={side} />
      <div className="id" ref={side}>
        <HereLink className="backto" to="/#people">
          <Sign of="back" />
          {t.person.back}
        </HereLink>
        <h1>
          {firstName} <br />
          {restOfName.join(' ')}
        </h1>
        <p className="intro" lang={person.introLang}>
          {person.intro}
        </p>
        <div className={tabs.length > 1 ? 'work-kinds' : 'work-kinds single'}>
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
        <Wall posts={shown} label={t.person.wall(firstName)} />
      ) : (
        <div className="wall bare">
          <h2>{t.person.nothing}</h2>
          <p>{t.person.nothingBody(firstName)}</p>
        </div>
      )}
      {last && (
        <PostWindow
          person={person}
          post={last}
          posts={shown}
          closing={!open}
          onTurn={(next) =>
            void navigate(`${home}/${next.id}`, { replace: true, preventScrollReset: true, state: location.state })
          }
          onClose={close}
          onGone={() => setLast(undefined)}
        />
      )}
    </section>
  )
}

export default function PersonPage({ params }: Route.ComponentProps) {
  const person = findPerson(params.username)
  if (!person) return <NotFound />
  // An address of a post that is gone still leads to the person.
  const open = publishedPosts(person.username).find((p) => p.id === params.post)
  return <Portfolio key={person.username} person={person} open={open} />
}
