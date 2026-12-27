/** Lets the logo smile: its "u" turns into the Senyum smile and blinks, and a soft wave runs through it during a wait. */
import { thinned, WOVEN } from '~/garis/loader'
import { clamp, lerp } from '~/garis/maths'
import { smilingU } from '~/garis/smile'
import { calm } from '~/garis/stage'
import { onWait } from '~/lib/waiting'
import { LETTERS } from './paths'

const SVG = 'http://www.w3.org/2000/svg'
const make = (name: string, attributes: Record<string, string>, ...inside: Element[]) => {
  const el = document.createElementNS(SVG, name)
  Object.entries(attributes).forEach(([key, value]) => el.setAttribute(key, value))
  el.append(...inside)
  return el
}

/** How long it goes on smiling after a tap, in milliseconds. */
const TAPPED = 1500
/** How long a blink takes, and how long after the smile began. In seconds. */
const BLINK = 0.26
const AFTER = 0.42
/** During a wait it blinks again after this long. */
const AGAIN = 2.6

type Woven = keyof typeof WOVEN

/** The lines that run through one letter while it is thinned out. */
function linesOf(key: Woven, thin: number, t: number) {
  const { box, way, gap } = WOVEN[key]
  const [left, top, right, bottom] = box
  const sway = gap * 0.42 * Math.min(1, thin * 2)
  const start = way > 0 ? left : right
  let d = ''
  for (let y = top - gap / 2; y < bottom + gap; y += gap) {
    for (let i = 0; i <= 8; i++) {
      const x = start + (way * (right - left) * i) / 8
      d += `${i ? 'L' : 'M'}${x.toFixed(0)} ${(y + Math.sin(x * 0.021 + y * 0.012 - t * 5) * sway).toFixed(1)}`
    }
  }
  return { d, width: gap * lerp(1.14, 0.3, clamp(thin * 2)) }
}

/**
 * Brings one logo to life. `host` is what someone points at or taps. With `waits`, it also shows when the site is
 * waiting for something. Returns how to stop.
 */
export function logoLife(svg: SVGSVGElement, host: Element, waits = false): () => void {
  const letter = svg.querySelector<SVGPathElement>('.u')!
  const beam = svg.querySelector<SVGGElement>('.beam')!
  const [lips, ...eyes] = [...beam.children]
  const quit = new AbortController()
  const on = { signal: quit.signal }

  let near = false
  let tapped: ReturnType<typeof setTimeout> | undefined
  let waiting = false
  /** From 0 for the letter to 1 for the smile, and how fast that changes. */
  let grin = 0
  let speed = 0
  /** Seconds since it began to smile, and since the wait began to show. */
  let since = 0
  let late = 0
  /** How much of the wave there is. */
  let idle = 0
  let frame = 0
  let last = 0
  let woven: { key: Woven; solid: Element; group: Element; lines: Element }[] = []

  const goal = () => Number(near || tapped !== undefined || waiting)

  const weave = () => {
    if (woven.length) return
    woven = (Object.keys(WOVEN) as Woven[]).map((key) => {
      const id = `woven-${key}`
      const lines = make('path', { fill: 'none', stroke: 'currentColor' })
      const clip = make('clipPath', { id }, make('path', { d: LETTERS[key], 'clip-rule': 'evenodd' }))
      const group = make('g', { display: 'none' }, clip, make('g', { 'clip-path': `url(#${id})` }, lines))
      svg.append(group)
      return { key, solid: svg.querySelector(`.${key}`)!, group, lines }
    })
  }
  const unweave = () => {
    for (const { solid, group } of woven) {
      solid.removeAttribute('display')
      group.remove()
    }
    woven = []
  }

  const put = () => {
    const smiles = grin > 0.001
    if (smiles) letter.setAttribute('display', 'none')
    else letter.removeAttribute('display')
    if (smiles) beam.removeAttribute('display')
    else beam.setAttribute('display', 'none')
    if (smiles) {
      const blink = (since - AFTER) % (waiting ? AGAIN : Infinity)
      const lid = blink > 0 && blink < BLINK && !calm.matches ? Math.abs((blink / BLINK) * 2 - 1) : 1
      const face = smilingU(1 - grin, lid)
      lips!.setAttribute('d', face.mouth)
      face.eyes.forEach((eye, i) =>
        Object.entries(eye).forEach(([key, value]) => eyes[i]!.setAttribute(key, value.toFixed(1))),
      )
    }
    for (const { key, solid, group, lines } of woven) {
      const thin = idle * thinned(WOVEN[key].box[0], late)
      const whole = thin < 0.01
      if (whole) {
        solid.removeAttribute('display')
        group.setAttribute('display', 'none')
        continue
      }
      const { d, width } = linesOf(key, thin, late)
      solid.setAttribute('display', 'none')
      group.removeAttribute('display')
      lines.setAttribute('d', d)
      lines.setAttribute('stroke-width', width.toFixed(1))
    }
  }

  const move = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const to = goal()
    for (let left = dt; left > 0; left -= 0.004) {
      speed += ((to - grin) * 210 - speed * 24) * 0.004
      grin += speed * 0.004
    }
    since += dt
    late += dt
    idle += (Number(waiting) - idle) * (1 - Math.exp(-dt * 6))
    if (!waiting && idle < 0.02) {
      idle = 0
      unweave()
    }
    const still = Math.abs(to - grin) + Math.abs(speed) < 0.002
    if (still) {
      grin = to
      speed = 0
    }
    put()
    const blinks = to === 1 && since < AFTER + BLINK
    frame = still && !blinks && !waiting && !idle ? 0 : requestAnimationFrame(move)
  }

  const change = () => {
    if (calm.matches) {
      grin = goal()
      return put()
    }
    if (goal() && grin < 0.1) since = 0
    if (frame) return
    last = performance.now()
    frame = requestAnimationFrame(move)
  }

  const approach = (is: boolean) => {
    near = is
    change()
  }
  host.addEventListener('pointerenter', (e) => (e as PointerEvent).pointerType === 'mouse' && approach(true), on)
  host.addEventListener('pointerleave', () => near && approach(false), on)
  host.addEventListener('focus', () => host.matches(':focus-visible') && approach(true), on)
  host.addEventListener('blur', () => near && approach(false), on)
  host.addEventListener(
    'pointerdown',
    (e) => {
      if ((e as PointerEvent).pointerType === 'mouse') return
      clearTimeout(tapped)
      tapped = setTimeout(() => {
        tapped = undefined
        change()
      }, TAPPED)
      change()
    },
    on,
  )
  const deaf = waits
    ? onWait((is) => {
        waiting = is
        if (is) {
          late = 0
          if (!calm.matches) weave()
        }
        change()
      })
    : undefined

  return () => {
    quit.abort()
    deaf?.()
    clearTimeout(tapped)
    cancelAnimationFrame(frame)
    unweave()
  }
}
