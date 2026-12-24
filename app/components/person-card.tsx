import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { disciplineName } from '~/data/disciplines'
import type { Person } from '~/data/types'
import { cover, pictureState } from '~/garis/engine'
import { calm, clamp, hovers, lerp, pointerMoving, span, type Scene } from '~/garis/stage'
import { useScene } from '~/garis/use-scene'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { picture } from '~/lib/media'
import { publishedPosts } from '~/lib/portfolio'
import { Sign, Tick } from './icons'
import { cardPitch, faceStill, liftFrom, standing } from './portrait'

const newestPicture = (p: Person) => {
  const post = publishedPosts(p.username)[0]
  return post && picture(post.media[0])
}

/**
 * One frame in the directory. The frame stays where it is: when the order is
 * stirred, another person flows into it. Point at it, or scroll past it on a
 * phone, and the person turns into their newest work.
 */
export function PersonCard({ person, turn }: { person: Person; turn: number }) {
  const { lang, t } = useLanguage()
  const card = useRef<HTMLAnchorElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const words = useRef<HTMLDivElement>(null)
  useEffect(() => arrive(card.current), [])
  // Who the words are about. They follow the drawing when someone else moves in.
  const [named, setNamed] = useState(person)
  const now = useRef({ from: person, to: person, flow: 0 })

  useEffect(() => {
    if (now.current.to === person) return
    now.current = { from: now.current.to, to: person, flow: 0 }
    card.current?.classList.remove('on')
    const flow = setTimeout(() => (now.current.flow = 0.0001), calm.matches ? 0 : (turn % 6) * 70)
    const swap = setTimeout(() => setNamed(person), calm.matches ? 0 : 520 + (turn % 6) * 70)
    return () => {
      clearTimeout(flow)
      clearTimeout(swap)
      now.current.flow ||= 0.0001
    }
  }, [person, turn])

  // The new words come up from below while the old ones leave at the top.
  const spoken = useRef(named)
  useLayoutEffect(() => {
    if (spoken.current === named) return
    spoken.current = named
    const { classList } = words.current!
    classList.add('from')
    void words.current!.offsetWidth
    classList.remove('from')
  }, [named])

  useScene(
    canvas,
    (): Scene => {
      let shown = 0
      // The lines settle into the face when it is first seen.
      let born = calm.matches ? 0 : 1
      const el = card.current!
      return {
        step(dt, view) {
          if (!el.classList.contains('in')) return false
          const fresh = born > 0
          born = Math.max(0, born - dt / 1.5)
          if (!hovers.matches) {
            const r = el.getBoundingClientRect()
            const y = (r.top + r.height / 2) / innerHeight
            el.classList.toggle('on', y < 0.47 && y > -0.6)
          }
          const s = now.current
          const work = newestPicture(s.to)
          const moving = s.from !== s.to
          const wanted =
            !moving && born < 0.4 && !!work && (el.classList.contains('on') || el.matches(':focus-visible'))
          if (wanted && pictureState(work) !== 'ready') return fresh
          const before = shown
          shown = calm.matches ? Number(wanted) : clamp(shown + (wanted ? dt / 1.15 : -dt / 0.8))
          if (s.flow && !shown) {
            s.flow += dt / 1.7
            if (s.flow >= 1 || calm.matches) {
              s.flow = 0
              s.from = s.to
              view.refresh()
            }
          }
          return fresh || shown !== before || s.flow > 0 || (shown < 1 && pointerMoving() && el.matches(':hover'))
        },
        paint(view) {
          const { w, h } = view
          const { from, to, flow } = now.current
          const rect = standing(w, h)
          const pitch = cardPitch(w)
          const work = newestPicture(from)
          if (from !== to && !shown) {
            view.draw({
              pitch,
              foot: 1,
              footAt: 0.45,
              mix: span(flow, 0, 1),
              a: { face: from.face, rect },
              b: { face: to.face, rect },
            })
          } else {
            view.draw({
              pitch,
              loose: span(born, 0, 1),
              foot: 1,
              // The words take the same room on every frame, so on a small one the shade starts higher.
              footAt: lerp(0.45, clamp(1 - 250 / h, 0.05, 0.32), span(shown, 0, 0.5)),
              pointer: view.pointer(),
              stir: 80,
              mix: clamp(shown * 1.25),
              a: { face: from.face, rect },
              b:
                work && shown
                  ? { picture: work, fill: span(shown, 0.42, 1), rect: cover(work, w, h, 1.02) }
                  : undefined,
            })
          }
        },
      }
    },
    1.3e6,
  )

  const point = (on: boolean) => (e: PointerEvent) => {
    if (e.pointerType !== 'touch') card.current?.classList.toggle('on', on)
  }
  return (
    <Link
      ref={card}
      className="card up"
      data-person={person.username}
      to={`/people/${person.username}`}
      viewTransition
      state={{ fromCrowd: true }}
      onClick={() => liftFrom(card.current!)}
      onPointerEnter={point(true)}
      onPointerLeave={point(false)}
    >
      <div className="sheet" style={faceStill(person)}>
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      <div className={named === person ? 'meta' : 'meta swap'} ref={words}>
        <ul className="does">
          {named.disciplines.map((d) => (
            <li key={d.id}>
              {disciplineName(d.id, lang)}
              {d.verified && <Tick />}
            </li>
          ))}
        </ul>
        <h3>{named.name}</h3>
        <div className="more">
          {named.batch === 'home' ? (
            <p className="batch" lang="id">
              {t.people.home}
            </p>
          ) : (
            <p className="batch">{t.people.batch(named.batch)}</p>
          )}
          <span className="pill go">
            {t.people.meet(named.name.split(' ')[0]!)}
            <span className="arrow">
              <Sign of="go" />
              <Sign of="go" />
            </span>
          </span>
        </div>
      </div>
    </Link>
  )
}
