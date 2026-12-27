import { memo, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { shortName } from '~/data/disciplines'
import { onFrame } from '~/data/on-frame'
import type { Person } from '~/data/types'
import { cover, expectPicture, faceState, pictureState } from '~/garis/engine'
import { calm, clamp, hovers, isLive, lerp, pageY, scrollPace, show, span, type Scene, windowHigh } from '~/garis/stage'
import { useLive } from '~/garis/use-live'
import { useLanguage } from '~/i18n'
import { arrive, isAwake } from '~/lib/arrive'
import { GROW, isNearby, joinCrowd, leaveCrowd, makeRoom, middleOf } from '~/lib/crowd'
import { drawnFrom, portraitOf } from '~/lib/media'
import { publishedPosts } from '~/lib/portfolio'
import { Sign, Tick } from './icons'
import { cardPitch, liftFrom, PlainPortrait, standing } from './portrait'

const newestPicture = (p: Person) => {
  const posts = publishedPosts(p.username)
  return posts.length ? drawnFrom(posts) : undefined
}

/** How long a pointer has to stay before its frame opens. Passing over is not pointing. */
const PAUSE = 35
/** How quickly the work fades in: nine tenths of it within a quarter of a second. */
const FADE = 9
/** On a phone, a row that flies past faster than this, in pixels per millisecond, isn't being read. */
const READING = 0.6

/** Is it on screen, or nearly? */
const inSight = (el: HTMLElement) => {
  const r = el.getBoundingClientRect()
  return r.bottom > -innerHeight * 0.1 && r.top < innerHeight * 1.1
}

interface Props {
  person: Person
  turn: number
  /** Which level its name has among the headings of the page. */
  level: 2 | 3
}

/**
 * One frame in the directory. The frame stays where it is: when the order is
 * stirred, another person flows into it. Point at it, or scroll past it on a
 * phone, and their newest work fades in.
 */
export const PersonCard = memo(function PersonCard({ person, turn, level }: Props) {
  const { lang, t, way } = useLanguage()
  const card = useRef<HTMLAnchorElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const words = useRef<HTMLDivElement>(null)
  // Who the words are about. They follow the drawing when someone else moves in.
  const [named, setNamed] = useState(person)
  const now = useRef({ from: person, to: person, flow: 0 })
  // How high the words are. The shade behind them follows that.
  const high = useRef(0)
  // A plain picture is only on the page where it is seen. Hundreds of hidden ones would slow down every scroll.
  const live = useLive()
  const [lost, setLost] = useState(false)
  // Pages are built with everyone's words. After that, only people near the screen carry more than their name.
  const [close, setClose] = useState(() => !isAwake())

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

  useLayoutEffect(() => {
    const scene = (): Scene => {
      const el = card.current!
      let shown = 0
      // The lines settle into the face when it is first seen, or when it comes back after a while.
      let born = 1
      let drawn: Person | undefined
      let tall = 0
      let gone = false
      return {
        step(dt, view) {
          const s = now.current
          // While someone new is on their way, the one before stays.
          const come = faceState(portraitOf(s.to))
          const here = faceState(portraitOf(s.from))
          if (gone !== (here === 'failed')) setLost((gone = !gone))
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
            const read = Math.abs(middleOf(el) - pageY() - windowHigh() * 0.44) <= view.h / 2 + 6
            el.classList.toggle('on', read && (el.classList.contains('on') || Math.abs(scrollPace()) < READING))
          }
          const work = newestPicture(s.to)
          const moving = s.from !== s.to
          const wanted = !moving && born < 0.4 && !!work && el.classList.contains('on')
          if (wanted && pictureState(work, 512) !== 'ready') return fresh || changed
          // While the page rests, the work of everyone on screen comes in. Then nobody has to wait for it.
          if (!born && !moving && work && !scrollPace()) expectPicture(work, 512)
          const before = shown
          // Quick at once and soft at the end, in both directions, also when the pointer changes its mind.
          shown = calm.matches ? Number(wanted) : lerp(shown, Number(wanted), 1 - Math.exp(-dt * FADE))
          if (Math.abs(shown - Number(wanted)) < 0.004) shown = Number(wanted)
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
          const grew = tall !== (tall = high.current)
          return fresh || changed || grew || shown !== before || s.flow > 0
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
              // The work fades in over a still portrait, and settles into the frame as it does.
              fade: shown,
              a: { face, rect },
              b:
                work && shown
                  ? { picture: work, size: 512, rect: cover(work, w, h, 1 + 0.05 * (1 - shown)) }
                  : undefined,
            })
          }
        },
      }
    }

    // Only while the person is near the screen do they have a drawing, and only then do they cost anything.
    const el = card.current!
    const sheet = canvas.current!
    let drawing: Scene | undefined
    let stop: (() => void) | undefined
    let off: (() => void) | undefined
    const text = words.current!
    const size = new ResizeObserver(([it]) => (high.current = it!.borderBoxSize[0]!.blockSize))
    const leave = joinCrowd(el, (near) => {
      setClose(near)
      el.classList.toggle('near', near)
      if (!near) {
        size.disconnect()
        stop?.()
        sheet.width = sheet.height = 1
        return
      }
      off ??= arrive(el)
      size.observe(text)
      if (isLive()) faceState(portraitOf(now.current.to))
      stop = show(sheet, (drawing ??= scene()), 1.3e6)
    })
    // The picture stays on the canvas, because a frame that a filter takes away still has to fade.
    return () => {
      leave()
      size.disconnect()
      stop?.()
      off?.()
    }
  }, [])
  // By now the directory has looked around for the first time.
  useEffect(() => setClose(isNearby(card.current!)), [])

  const point = (on: boolean) => (e: PointerEvent) => {
    if (e.pointerType === 'touch') return
    clearTimeout(asked.current)
    if (on) asked.current = setTimeout(open, PAUSE, true)
    else if (!card.current!.matches(':focus-visible')) open(false)
  }
  const does = onFrame(named.disciplines, publishedPosts(named.username))
  return (
    <Link
      ref={card}
      className="card up"
      data-person={person.username}
      to={way(`/people/${person.username}`)}
      viewTransition
      state={{ fromCrowd: true }}
      onClick={() => liftFrom(card.current!)}
      onPointerEnter={point(true)}
      onPointerLeave={point(false)}
      onFocus={() => card.current!.matches(':focus-visible') && open(true)}
      onBlur={() => !card.current!.matches(':hover') && open(false)}
    >
      <div className={lost ? 'sheet plain' : 'sheet'}>
        {(!live || lost) && <PlainPortrait person={named} />}
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      <div className={named === person ? 'meta' : 'meta swap'} ref={words}>
        {close ? (
          <ul className="does">
            {does.first.map((d) => (
              <li key={d.id}>
                {shortName(d.id, lang)}
                {d.verified && <Tick of={d.id} />}
              </li>
            ))}
            {does.more > 0 && (
              <li>
                <span aria-hidden="true">+{does.more}</span>
                <span className="vh">{t.people.more(does.more)}</span>
              </li>
            )}
          </ul>
        ) : (
          <p className="does">{named.disciplines.map((d) => shortName(d.id, lang)).join(', ')}</p>
        )}
        <h3 aria-level={level}>{named.name}</h3>
        {close && (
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
        )}
      </div>
    </Link>
  )
})
