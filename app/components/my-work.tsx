import { SmileDrawn } from './doing'
import { useWait } from '~/lib/waiting'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { SmileMark } from '~/brand/logo'
import { disciplineNames } from '~/data/disciplines'
import { ask, type Member } from '~/house'
import { bring } from '~/house/film'
import type { Work } from '~/house/posts'
import type { Works } from '~/house/use-works'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { stillOf } from '~/lib/media/still'
import { useOrder } from '~/lib/use-order'
import { Sign } from './icons'
import { MediaImage } from './media-image'
import { Rise } from './rise'

/** What to call a post. People don't give their work a title, so it is known by what they wrote. */
function useName() {
  const { lang, t } = useLanguage()
  return (w: Work) =>
    w.client || w.caption || disciplineNames(w.disciplines, lang) || t.work.unnamed
}

/** One post as its author finds it back: the picture, and below it how things stand. */
function Piece({ work, me, way, smiles, movable }: { work: Work; me: Member; way: string; smiles?: number; movable: boolean }) {
  const { t } = useLanguage()
  const m = t.work
  const name = useName()(work)
  const cover = work.files[0]
  useEffect(() => {
    if (cover?.ready) void bring(cover.media)
  }, [cover && stillOf(cover.media)])
  const shut = work.published && work.files.some((f) => !f.ready)
  const state = !work.published
    ? m.draft
    : work.hidden
      ? m.hidden
      : shut
        ? m.shut
        : me.status === 'offline'
          ? m.away
          : m.way[way as keyof typeof m.way]
  const own = !work.client && work.caption ? work.lang : undefined
  return (
    <li className="piece up" ref={arrive} data-sort={work.id}>
      <Link className="cover" to={`?post=${work.id}`} viewTransition draggable={false}>
        {cover ? (
          <MediaImage
            media={cover.media}
            alt=""
            draggable={false}
            fallback={<span className="lost">{t.post.noPicture}</span>}
          />
        ) : (
          <span className="lost">{m.noFile}</span>
        )}
        <span className="vh">{name}</span>
      </Link>
      {movable && (
        <button type="button" className="orb grip" data-handle aria-label={m.move(name)}>
          <Sign of="grip" />
        </button>
      )}
      <p className="called" lang={own} aria-hidden="true">
        {name}
      </p>
      <p className={work.published && !work.hidden && !shut ? `way ${way}` : 'way'}>{state}</p>
      {!!smiles && (
        <p className="smiled">
          <SmileMark />
          <span aria-hidden="true">{smiles}</span>
          <span className="vh">{t.post.smiles(smiles)}</span>
        </p>
      )}
      {work.hidden && <p className="why">{work.hidden}</p>}
    </li>
  )
}

/** Everything someone made, under their page: what hangs on the wall, and what doesn't yet. */
export function MyWork({ me, my, done, proud }: { me: Member; my: Works; done?: string; proud?: boolean }) {
  const { t } = useLanguage()
  const m = t.work
  const nameOf = useName()
  const { works, setWorks, smiles, lost, load, wayOf } = my
  const [said, setSaid] = useState('')
  useWait(!works && !lost)
  const wall = works?.filter((w) => w.published) ?? []
  const drafts = works?.filter((w) => !w.published) ?? []

  const ids = wall.map((w) => w.id)
  const order = useOrder(
    ids,
    (next, id) => {
      const it = wall.find((w) => w.id === id)
      if (it) setSaid(m.movedTo(nameOf(it), next.indexOf(id) + 1, next.length))
      const placed = next.flatMap((id) => wall.find((w) => w.id === id) ?? [])
      setWorks([...placed, ...drafts])
    },
    (next) => {
      ask('order_posts', { which: next }).then(load, load)
    },
  )

  const add = (
    <Link className="pill" to="?post=new" viewTransition>
      <Sign of="add" />
      {m.add}
    </Link>
  )
  return (
    <section className="mine" id="work">
      <header>
        <div>
          <Rise as="h2">{m.title}</Rise>
          <p className="lead up" ref={arrive}>
            {works && !works.length ? m.first : m.lead}
          </p>
        </div>
        <div className="up" ref={arrive}>
          {add}
        </div>
      </header>
      {done && (
        <p className="done-now" role="status">
          {proud && <SmileDrawn once />}
          {done}
        </p>
      )}
      <p className="vh" aria-live="polite">
        {said}
      </p>
      {me.status === 'waiting' && (
        <p className="help" ref={arrive}>
          {m.wait}
        </p>
      )}
      {lost && (
        <p className="help wrong" role="alert">
          {m.lost}{' '}
          <button type="button" className="word" onClick={() => void load()}>
            {t.join.again}
          </button>
        </p>
      )}
      {wall.length > 0 && (
        <div className="hung">
          <h3>{m.wall}</h3>
          {wall.length > 1 && <p className="quiet">{m.order}</p>}
          <div className={order.lifted ? 'pieces sorting' : 'pieces'} ref={order.root} {...order.hands}>
            <ul>
              {wall.map((w) => (
                <Piece key={w.id} work={w} me={me} way={wayOf(w)} smiles={smiles.get(w.id)} movable={wall.length > 1} />
              ))}
            </ul>
          </div>
        </div>
      )}
      {drafts.length > 0 && (
        <div className="hung">
          <h3>{m.drafts}</h3>
          <p className="quiet">{m.draftsBody}</p>
          <div className="pieces">
            <ul>
              {drafts.map((w) => (
                <Piece key={w.id} work={w} me={me} way="" movable={false} />
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  )
}
