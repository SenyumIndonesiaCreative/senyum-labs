import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { shortName } from '~/data/disciplines'
import type { Person } from '~/data/types'
import { cover, faceState, pictureState } from '~/garis/engine'
import { calm, clamp, hovers, pointerMoving, span, type Scene } from '~/garis/stage'
import { useScene } from '~/garis/use-scene'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { GROW, leaveCrowd, makeRoom } from '~/lib/crowd'
import { picture, portraitOf } from '~/lib/media'
import { publishedPosts } from '~/lib/portfolio'
import { Sign, Tick } from './icons'
import { cardPitch, liftFrom, PlainPortrait, standing } from './portrait'

const newestPicture = (p: Person) => {
  const post = publishedPosts(p.username)[0]
  return post && picture(post.media[0])
}

/** How long a pointer has to stay before its frame opens. Passing over is not pointing. */
const PAUSE = 50

/** Is it on screen, or nearly? */
const inSight = (el: HTMLElement) => {
  const r = el.getBoundingClientRect()
  return r.bottom > -innerHeight * 0.1 && r.top < innerHeight * 1.1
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

  const asked = useRef<ReturnType<typeof setTimeout>>(undefined)
  const open = (on: boolean) => {
    clearTimeout(asked.current)
    const el = card.current!
    el.classList.toggle('on', on)
    if (!hovers.matches || calm.matches) return
    if (on) makeRoom(el)
    else leaveCrowd(el)
  }
  useEffect(() => {
    const el = card.current!
    return () => {
      clearTimeout(asked.current)
      leaveCrowd(el)
    }
  }, [])

  useEffect(() => {
    if (now.current.to === person) return
    open(false)
    // Nobody sees the change in a frame that is far away, or without movement.
    if (calm.matches || !inSight(card.current!)) {
      now.current = { from: person, to: person, flow: 0 }
      setNamed(person)
      return
    }
    now.current = { from: now.current.to, to: person, flow: 0 }
    const flow = setTimeout(() => (now.current.flow = 0.0001), (turn % 7) * 60)
    const swap = setTimeout(() => setNamed(person), 520 + (turn % 7) * 60)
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
      const el = card.current!
      const sheet = el.querySelector('.sheet')!
      let shown = 0
      // The lines settle into the face when it is first seen, or when it comes back after a while.
      let born = 1
      let drawn: Person | undefined
      let tall = 0
      return {
        step(dt, view) {
          const s = now.current
          // While someone new is on their way, the one before stays.
          const come = faceState(portraitOf(s.to))
          const here = faceState(portraitOf(s.from))
          sheet.classList.toggle('plain', here === 'failed')
          if (here !== 'ready') {
            born = 1
            return false
          }
          if (!el.classList.contains('in')) return false
          // Someone else may have moved in without any movement. That needs a new drawing too.
          const changed = drawn !== s.from
          drawn = s.from
          const fresh = born > 0
          born = calm.matches ? 0 : Math.max(0, born - dt / 1.5)
          // On a touch screen, the row being read turns into work, one row at a time.
          if (!hovers.matches) {
            const middle = el.parentElement!.getBoundingClientRect().top + el.offsetTop + el.offsetHeight / 2
            el.classList.toggle('on', Math.abs(middle - innerHeight * 0.44) <= el.offsetHeight / 2 + 6)
          }
          const work = newestPicture(s.to)
          const moving = s.from !== s.to
          const wanted = !moving && born < 0.4 && !!work && el.classList.contains('on')
          if (wanted && pictureState(work, 512) !== 'ready') return fresh || changed
          const before = shown
          shown = calm.matches ? Number(wanted) : clamp(shown + (wanted ? dt : -dt / 0.7))
          // The one in front is shown larger, so it is drawn larger too.
          view.zoomed = hovers.matches && !calm.matches && (shown || wanted) ? 1 + GROW / view.w : 1
          if (s.flow && !shown && come !== 'loading') {
            s.flow += dt / 1.7
            if (s.flow >= 1) {
              s.flow = 0
              s.from = s.to
              view.refresh()
            }
          }
          const grew = tall !== (tall = words.current!.offsetHeight)
          return (
            fresh ||
            changed ||
            grew ||
            shown !== before ||
            s.flow > 0 ||
            (shown < 1 && pointerMoving() && el.classList.contains('on'))
          )
        },
        paint(view) {
          const { w, h } = view
          const { from, to, flow } = now.current
          const rect = standing(w, h)
          const base = {
            pitch: cardPitch(w),
            foot: 1,
            // The shade follows the height of the words.
            footAt: clamp(0.73 - tall / h, 0.04, 0.47),
          }
          const face = portraitOf(from)
          const work = newestPicture(from)
          if (from !== to && !shown) {
            view.draw({
              ...base,
              mix: span(flow, 0, 1),
              a: { face, rect },
              b: { face: portraitOf(to), rect },
            })
          } else {
            view.draw({
              ...base,
              loose: span(born, 0, 1),
              pointer: view.pointer(),
              stir: clamp(w * 0.3, 44, 80),
              mix: clamp(shown * 1.25),
              a: { face, rect },
              b:
                work && shown
                  ? { picture: work, size: 512, fill: span(shown, 0.42, 1), rect: cover(work, w, h, 1.02) }
                  : undefined,
            })
          }
        },
      }
    },
    1.3e6,
  )

  const point = (on: boolean) => (e: PointerEvent) => {
    if (e.pointerType === 'touch') return
    clearTimeout(asked.current)
    if (on) asked.current = setTimeout(open, PAUSE, true)
    else if (!card.current!.matches(':focus-visible')) open(false)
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
      onFocus={() => card.current!.matches(':focus-visible') && open(true)}
      onBlur={() => !card.current!.matches(':hover') && open(false)}
    >
      <div className="sheet">
        <PlainPortrait person={named} />
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      <div className={named === person ? 'meta' : 'meta swap'} ref={words}>
        <ul className="does">
          {named.disciplines.map((d) => (
            <li key={d.id}>
              {shortName(d.id, lang)}
              {d.verified && <Tick />}
            </li>
          ))}
        </ul>
        <h3>{named.name}</h3>
        <div className="more">
          {typeof named.batch === 'number' ? (
            <p className="batch">{t.people.batch(named.batch)}</p>
          ) : (
            <p className="batch" lang="id">
              {t.people.kin[named.batch]}
            </p>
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
