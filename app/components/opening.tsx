import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { Person } from '~/data/types'
import { cover, faceState, isDarkOnTop, lowBrightness, mixColour, pictureState } from '~/garis/engine'
import { calm, clamp, lerp, pageY, show, span, type Scene } from '~/garis/stage'
import { useLanguage } from '~/i18n'
import { arrive, isAwake } from '~/lib/arrive'
import { finishedIn, largePicture, portraitOf, type Portrait } from '~/lib/media'
import { publishedPosts } from '~/lib/portfolio'
import { useVisitOrder, visitOrder } from '~/lib/use-visit-order'
import { HereLink } from './here-link'
import { Rise } from './rise'
import { Roll } from './roll'

/** When each piece of text comes and goes, as parts of the whole scroll. */
const TIMES = [
  [-1, 0, 0.07, 0.12],
  [0.19, 0.24, 0.36, 0.41],
  [0.56, 0.61, 0.7, 0.75],
  [0.87, 0.93, 2, 3],
] as const

/**
 * How the opening spends its scroll. Every scene holds still for well over a
 * screen, and only the parts in between move the drawing. Each entry says how
 * many screens it lasts, and how far the drawing has come at the end of it.
 */
const ACTS = [
  [0.7, 0.035],
  [0.9, 0.24],
  [1.6, 0.36],
  [1.1, 0.61],
  [1.6, 0.7],
  [1, 0.93],
  [1.6, 1],
] as const
const SCREENS = ACTS.reduce((sum, [screens]) => sum + screens, 0)

/** From how far the page has scrolled to how far the drawing has come, both 0 to 1. */
function act(scrolled: number): number {
  let left = scrolled * SCREENS
  let from = 0
  for (const [screens, to] of ACTS) {
    if (left <= screens) return lerp(from, to, left / screens)
    left -= screens
    from = to
  }
  return 1
}
/** The most the drawing moves in a second, so even a hard flick plays each change at a speed one can follow. */
const PACE = 0.42

/** How sharp the work is kept, because it fills the screen. */
const SHARP = 2048

interface Guest {
  person: Person
  face: Portrait
  /** Their newest photo or design, large enough for a whole screen. Empty when all they have moves. */
  work: readonly string[]
}

/** Where things are, in pixels. Read when a size changes, not in every frame. */
interface Place {
  /** The story's place on the page. */
  top: number
  high: number
  /** Where the button under the introduction ends. On a phone, the portrait must not touch it. */
  below: number
}

interface Parts {
  place: Readonly<Place>
  says: HTMLElement[]
  who: HTMLElement
  bar: HTMLElement | null
}

/**
 * One tall scroll and one drawing that keeps changing: a face, the lines it is
 * made of, something that person made, and the Senyum smile. The first guest is
 * whoever this visit's order puts first, so everyone gets the same chance. The
 * work comes from the first of them who has a photo or a design. When nobody
 * does, the lines go back into the portrait.
 */
function openingScene(
  { place, says, who, bar }: Parts,
  guests: Guest[],
  onFacing: (p: Person) => void,
  /** Whose work it is, or nobody's when there is none to show. */
  onLead: (p: Person | null) => void,
): Scene {
  const withWork = (from: number) => guests.findIndex((g, n) => n >= from && g.work.length > 0)
  let lead = Math.max(0, withWork(0))
  let bare = false
  let at = 0
  let mix = 0
  let wait = 0
  let loose = calm.matches ? 0 : 1
  let q = -1
  let goHome = false
  let named = 0
  const next = () => (goHome ? lead : (at + 1) % guests.length)
  const progress = (h: number) => act(clamp((pageY() - place.top) / (place.high - h)))

  return {
    step(dt, { h }) {
      // The drawing follows the scroll with a little weight, so a mouse wheel never makes it jump.
      const real = progress(h)
      const past = pageY() > place.top + place.high - h + 2
      q =
        calm.matches || q < 0 || Math.abs(real - q) < 0.0002
          ? real
          : q + clamp((real - q) * (1 - Math.exp(-dt * 8.5)), -PACE * dt, PACE * dt)
      // The lines can only gather into a portrait that has come in.
      if (isAwake() && faceState(guests[at]!.face) !== 'loading') loose = Math.max(0, loose - dt / 2.2)
      // The story needs the first guest's picture. If it can't be read, someone else opens the page.
      if (!bare && pictureState(guests[lead]!.work, SHARP) === 'failed') {
        const other = q < 0.02 ? withWork(lead + 1) : -1
        bare = other < 0
        if (!bare) {
          lead = other
          goHome = true
          mix ||= 0.001
        }
        onLead(bare ? null : guests[lead]!.person)
      }
      if (q > 0.05 && at !== lead) {
        mix ||= 0.001
        goHome = true
      }
      if (mix) {
        mix += dt / (goHome ? 0.9 : 2.1)
        if (mix >= 1) {
          at = next()
          mix = wait = 0
          goHome = false
        }
      } else if (q < 0.03 && !calm.matches && guests.length > 1) {
        wait += dt
        const come = faceState(guests[next()]!.face) !== 'loading'
        if (wait > 3.4 && come) mix = 0.001
      }
      const facing = mix > 0.5 ? next() : at
      if (facing !== named) {
        named = facing
        onFacing(guests[facing]!.person)
      }
      says.forEach((el, n) => {
        const [a, b, c, d] = TIMES[n]!
        const o = span(q, a, b) * (1 - span(q, c, d))
        el.style.opacity = String(o)
        el.style.visibility = o > 0.01 ? 'visible' : 'hidden'
        el.classList.toggle('on', o > 0.6)
        if (n && o > 0.12) el.firstElementChild!.classList.add('in')
        else if (n && o < 0.01) el.firstElementChild!.classList.remove('in')
        if (!calm.matches) el.style.transform = `translateY(${(1 - o) * (q > c ? -34 : 34)}px)`
      })
      const o = 1 - span(q, 0.04, 0.08)
      who.style.opacity = String(o)
      who.style.visibility = o > 0.01 ? 'visible' : 'hidden'
      const onPicture = !bare && q > 0.545 && q < 0.8 && pageY() < place.high - h
      bar?.classList.toggle('light', onPicture && isDarkOnTop(guests[lead]!.work))
      // The story is over and scrolls away. The people below it need the strength now.
      return !past || q !== real
    },
    paint(view) {
      const { w, h } = view
      const tall = w <= 820
      // On a phone the portrait stands under the button. If that leaves little room, the shoulders run off
      // the screen, but the smile stays above the name. On its side, a phone has room next to the words.
      const under = tall && !(w > h && h <= 520)
      const { below } = place
      const room = h - below
      const size = under
        ? Math.min(w * 1.18, h * 0.62, Math.max(room, (room - 60) * 1.52))
        : Math.min(h * 0.9, w * 0.62)
      const cx = under ? w * 0.56 : w - size * 0.5 - w * 0.02
      const top = Math.max(h - size, under ? below : 0)
      const rect: [number, number, number, number] = [cx, top + size / 2 + 2, size, size]
      const first = guests[lead]!
      const full = cover(first.work, w, h, 1.02)
      const eye: [number, number] = [cx + size * 0.055, rect[1] - size * 0.05]
      const z = span(q, 0.08, 0.27) * (1 - span(q, 0.42, 0.62))
      const base = {
        pitch: tall ? 5 : clamp(w / 225, 5, 8.4),
        pointer: view.pointer(),
        stir: tall ? 80 : 130,
      }
      const near = {
        ...base,
        focus: eye,
        at: [lerp(eye[0], w * (tall ? 0.6 : 0.72), z), lerp(eye[1], h / 2, z)] as [number, number],
        zoom: Math.exp(z * Math.log(9)),
        edge: 1,
      }
      if (q < 0.42 || (bare && q < 0.76)) {
        view.draw({
          ...near,
          loose: span(loose, 0, 1),
          mix,
          a: { face: guests[at]!.face, rect },
          b: { face: guests[next()]!.face, rect },
        })
      } else if (q < 0.76) {
        view.draw({
          ...near,
          mix: span(q, 0.42, 0.58),
          foot: span(q, 0.52, 0.62) * 0.95 * (1 - span(q, 0.72, 0.76)),
          // On a bright picture the shade starts higher, so the white words stay readable.
          footAt: lerp(0.5, 0.34, span(lowBrightness(first.work), 0.4, 0.75)),
          a: { face: first.face, rect },
          b: { picture: first.work, size: SHARP, fill: span(q, 0.5, 0.63), rect: full },
        })
      } else {
        const g = Math.min(tall ? w * 1.05 : w * 0.46, h * (tall ? 0.5 : 0.86))
        const sun = span(q, 0.78, 0.9)
        view.draw({
          ...base,
          mix: span(q, 0.78, 0.94),
          relief: bare ? lerp(11, 9, sun) : 9,
          edge: 1,
          paper: mixColour('#f4f4f1', '#f2b441', sun),
          faint: mixColour('#d2d2cd', '#d99a24', sun),
          a: bare
            ? { face: first.face, rect }
            : { picture: first.work, size: SHARP, fill: 1 - span(q, 0.76, 0.86), rect: full },
          b: { smile: true, rect: tall ? [w / 2, h * 0.33, g, g] : [w * 0.74, h * 0.5, g, g] },
        })
      }
    },
  }
}

export function Opening() {
  const { t, way } = useLanguage()
  const order = useVisitOrder()
  const story = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const who = useRef<HTMLAnchorElement>(null)
  const [facing, setFacing] = useState<Person>()
  /** Whose work the opening shows. Nobody's when there is none, and unknown until the page is awake. */
  const [lead, setLead] = useState<Person | null>()

  // The guests are fixed when the page opens. Stirring the directory later doesn't restart the story.
  useEffect(() => {
    const guests = visitOrder().flatMap((person) => {
      const posts = publishedPosts(person.username)
      if (!posts.length) return []
      const work = finishedIn(posts)
      return { person, face: portraitOf(person), work: work ? largePicture(work) : [] }
    })
    if (!guests.length) return
    const bar = document.querySelector<HTMLElement>('.bar')
    setFacing(guests[0]!.person)
    setLead(guests.find((g) => g.work.length)?.person ?? null)
    const box = story.current!
    const says = [...box.querySelectorAll<HTMLElement>('.say')]
    const button = box.querySelector<HTMLElement>('.s0 .pill')!
    const place = { top: 0, high: 0, below: 0 }
    const measure = () => {
      place.top = box.offsetTop
      place.high = box.offsetHeight
      place.below = says[0]!.offsetTop + button.offsetTop + button.offsetHeight + 8
    }
    measure()
    const sizes = new ResizeObserver(measure)
    for (const el of [box, canvas.current!, says[0]!]) sizes.observe(el)
    const parts = { place, says, who: who.current!, bar }
    const stop = show(canvas.current!, openingScene(parts, guests, setFacing, setLead), 3e6)
    return () => {
      stop()
      sizes.disconnect()
      bar?.classList.remove('light')
    }
  }, [])

  const m = t.opening
  return (
    <section className="story" ref={story}>
      <div className="stage">
        <canvas ref={canvas} aria-hidden="true" />
        <div className="say s0">
          <Rise as="h1">
            {m.title[0]}
            <br />
            {m.title[1]}
          </Rise>
          <p className="up" ref={arrive}>
            {m.lead}
          </p>
          <HereLink className="pill up" ref={arrive} to="/#people">
            {m.cta}
          </HereLink>
        </div>
        <Link className="who" ref={who} to={way(facing ? `/people/${facing.username}` : '/people')} viewTransition>
          {facing && (
            <>
              {m.now}{' '}
              <b>
                <Roll text={facing.name} />
              </b>
            </>
          )}
        </Link>
        <div className="say s1 cut">
          <Rise as="h2" late>
            {m.closer}
          </Rise>
          <p>{m.closerBody}</p>
        </div>
        <div className={lead === null ? 'say s2 back cut' : 'say s2'}>
          <Rise as="h2" late>
            {m.then}
          </Rise>
          <p>{lead === null ? m.thenBack : m.thenBody((lead ?? order[0]!).name)}</p>
        </div>
        <div className="say s3">
          <Rise as="h2" late>
            {m.family}
          </Rise>
          <p>{m.familyBody}</p>
        </div>
      </div>
    </section>
  )
}
