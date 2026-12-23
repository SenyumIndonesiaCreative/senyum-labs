import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { disciplineName } from '~/data/disciplines'
import type { Person } from '~/data/types'
import { cover, pictureState } from '~/garis/engine'
import { calm, clamp, hovers, lerp, pointerMoving, span, type Scene } from '~/garis/stage'
import { useScene } from '~/garis/use-scene'
import { useLanguage } from '~/i18n'
import { picture } from '~/lib/media'
import { publishedPosts } from '~/lib/portfolio'
import { faceStill } from './portrait'
import { Tick } from './icons'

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
  // Who the words are about. They follow the drawing when someone else moves in.
  const [named, setNamed] = useState(person)
  const now = useRef({ from: person, to: person, flow: 0 })

  useEffect(() => {
    if (now.current.to === person) return
    now.current = { from: now.current.to, to: person, flow: 0 }
    card.current?.classList.remove('on')
    const flow = setTimeout(() => (now.current.flow = 0.0001), calm.matches ? 0 : (turn % 6) * 70)
    const words = setTimeout(() => setNamed(person), calm.matches ? 0 : 650)
    return () => {
      clearTimeout(flow)
      clearTimeout(words)
      now.current.flow ||= 0.0001
    }
  }, [person, turn])

  useScene(
    canvas,
    (): Scene => {
      let shown = 0
      const el = card.current!
      return {
        step(dt, view) {
          if (!hovers.matches) {
            const r = el.getBoundingClientRect()
            const y = (r.top + r.height / 2) / innerHeight
            el.classList.toggle('on', y < 0.47 && y > -0.6)
          }
          const s = now.current
          const work = newestPicture(s.to)
          const moving = s.from !== s.to
          const wanted = !moving && !!work && (el.classList.contains('on') || el.matches(':focus-visible'))
          if (wanted && pictureState(work) !== 'ready') return false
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
          return shown !== before || s.flow > 0 || (shown < 1 && pointerMoving() && el.matches(':hover'))
        },
        paint(view) {
          const { w, h } = view
          const { from, to, flow } = now.current
          const side = Math.max(w, h)
          const rect: [number, number, number, number] = [w / 2, h - side / 2, side, side]
          const pitch = clamp(w / 138, 3.6, 5.2)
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
              foot: 1,
              footAt: lerp(0.45, 0.32, span(shown, 0, 0.5)),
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
      className="card"
      to={`/people/${person.username}`}
      viewTransition
      onPointerEnter={point(true)}
      onPointerLeave={point(false)}
    >
      <div className="sheet" style={faceStill(person)}>
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      <div className={named === person ? 'meta' : 'meta swap'}>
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
          <div>
            <p lang={named.introLang}>{named.intro}</p>
            <b>{t.people.meet(named.name.split(' ')[0]!)}</b>
          </div>
        </div>
      </div>
    </Link>
  )
}
