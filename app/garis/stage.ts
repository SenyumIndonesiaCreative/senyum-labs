/**
 * One drawing loop for the whole site. Canvases join when their component
 * appears, and only those on screen are drawn.
 */
import { awaitsFace, draw, prepare, type Drawing } from './engine'

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, m: number) => a + (b - a) * m
/** 0 before a, 1 after b, eased in between. */
export const span = (v: number, a: number, b: number) => {
  const x = clamp((v - a) / (b - a))
  return x * x * (3 - 2 * x)
}

const query = (q: string) => (typeof matchMedia === 'undefined' ? { matches: false } : matchMedia(q))
/** The visitor asked their device for less movement. */
export const calm = query('(prefers-reduced-motion: reduce)')
/** The visitor has a pointer that can rest on something. */
export const hovers = query('(hover: hover) and (pointer: fine)')

export interface Scene {
  /** Moves time forward. Returns true while something is moving. */
  step(dt: number, view: View): boolean
  /** Draws the current moment. */
  paint(view: View): void
}

export interface View {
  readonly canvas: HTMLCanvasElement
  w: number
  h: number
  /** How much larger the frame is shown than it is laid out, so it can stay sharp. */
  zoomed: number
  /** Asks for one more drawing, for example after the size changed. */
  refresh(): void
  draw(o: Drawing): void
  /** Where the pointer drags the lines, relative to this canvas. */
  pointer(): number[][]
}

interface Entry extends View {
  scene: Scene
  context: CanvasRenderingContext2D
  most: number
  near: boolean
  stale: boolean
  turn: number
}

const entries = new Set<Entry>()
let ready = false
let started: Promise<void> | undefined
let frame = 0
let last = 0
let clock = 0
let beat = 0
let turns = 0
let slow = 0
let quick = 0
let drops = 0
let quality = 1
/** A resting drawing is redrawn every so many frames. */
let rest = 3
let forgiveUntil = Infinity
/** Things other than drawings that move along with the page, such as the curved edges. */
const followers = new Set<(dt: number) => void>()

/* The pointer drags the lines along, and they take a moment to settle. */
const hand = {
  x: -999,
  y: -999,
  vx: 0,
  vy: 0,
  dots: Array.from({ length: 4 }, () => [-999, -999, 0, 0] as [number, number, number, number]),
  moving: false,
}
/** True while the lines still swing after the pointer moved. */
export const pointerMoving = () => hand.moving

function follow(e: PointerEvent) {
  if (e.pointerType === 'touch' && !e.isPrimary) return
  if (hand.x > -900) {
    hand.vx += (e.clientX - hand.x) * 0.5
    hand.vy += (e.clientY - hand.y) * 0.5
  }
  hand.x = e.clientX
  hand.y = e.clientY
}

function trail(dt: number) {
  if (calm.matches) return
  let { x, y } = hand
  hand.dots.forEach((d, i) => {
    const f = 1 - Math.exp(-dt * (15 - i * 3.2))
    if (d[0] < -900) {
      d[0] = x
      d[1] = y
    } else {
      d[0] += (x - d[0]) * f
      d[1] += (y - d[1]) * f
    }
    d[2] += (clamp(hand.vx * (1 - i * 0.2), -60, 60) - d[2]) * f * 0.6
    d[3] += (clamp(hand.vy * (1 - i * 0.2), -60, 60) - d[3]) * f * 0.6
    x = d[0]
    y = d[1]
  })
  const ease = Math.exp(-dt * 7)
  hand.vx *= ease
  hand.vy *= ease
  hand.moving = Math.abs(hand.dots[3]![2]) + Math.abs(hand.dots[3]![3]) > 0.4
}

function fit(e: Entry) {
  const w = e.canvas.clientWidth
  const h = e.canvas.clientHeight
  const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(e.most / Math.max(1, w * h))) * quality * e.zoomed
  const W = Math.round(w * k)
  const H = Math.round(h * k)
  if (e.canvas.width !== W || e.canvas.height !== H) {
    e.canvas.width = W
    e.canvas.height = H
    e.stale = true
  }
  e.w = w
  e.h = h
}

/** With a crowd on the page, resting drawings take longer turns, and the ones far away give their memory back. */
function spare() {
  let near = 0
  for (const e of entries) {
    if (e.near) near++
    else if (e.canvas.width > 1) {
      const r = e.canvas.getBoundingClientRect()
      if (r.bottom < -innerHeight || r.top > innerHeight * 2) e.canvas.width = e.canvas.height = 1
    }
  }
  rest = Math.max(3, Math.ceil(near / 7))
}

function step(dt: number) {
  beat++
  if (beat % 30 === 0) spare()
  trail(dt)
  // Nothing shows through the greeting yet, so the device can keep its strength for that.
  const covered = document.documentElement.classList.contains('arriving')
  for (const e of entries) {
    if (!e.near) continue
    fit(e)
    if (!e.w || !e.h) continue
    const busy = e.scene.step(dt, e)
    // Resting drawings take turns; anything moving is drawn every frame.
    if (covered) e.stale = true
    else if (busy || e.stale || (!calm.matches && (beat + e.turn) % rest === 0)) {
      e.stale = false
      e.scene.paint(e)
    }
  }
}

function loop(now: number) {
  frame = entries.size ? requestAnimationFrame(loop) : 0
  const gap = now - last
  const dt = Math.min(0.05, gap / 1000 || 0.016)
  last = now
  if (!calm.matches) clock += dt
  // If this device cannot keep up, draw fewer pixels rather than fewer frames.
  if (gap < 200) {
    slow = gap > 26 ? slow + 1 : Math.max(0, slow - 0.5)
    if (slow > 45 && quality > 0.6 && now > forgiveUntil) {
      quality *= 0.8
      slow = quick = 0
      drops++
    }
  }
  // It may only have been a busy moment, so sharpness comes back, unless it keeps slipping.
  quick = gap < 19 ? quick + 1 : 0
  if (quick > 200 && quality < 1 && drops < 4) {
    quality = Math.min(1, quality / 0.8)
    quick = 0
  }
  followers.forEach((f) => f(Math.max(dt, 0.004)))
  step(dt)
}

function run() {
  if (ready && !frame && entries.size) frame = requestAnimationFrame(loop)
}

/** Calls back on every frame while anything is drawn. Returns how to stop. */
export function everyFrame(f: (dt: number) => void): () => void {
  followers.add(f)
  return () => void followers.delete(f)
}

/** A new page is always busy for a moment. That says nothing about how fast the device is. */
export function forgive() {
  forgiveUntil = performance.now() + 1800
  slow = 0
}

let observer: IntersectionObserver | undefined
const byElement = new WeakMap<Element, Entry>()

/** Gets the drawing ready. Settles when it can draw, or when it is clear that it can't. */
export function start(): Promise<void> {
  return (started ??= isLive() ? begin() : Promise.resolve())
}

/** Waits a moment for the first portrait, so the page doesn't open on empty lines. */
async function firstFace() {
  const until = performance.now() + 3000
  const pause = () => new Promise((done) => setTimeout(done, 40))
  // The drawings ask for their portraits in their first frames.
  await pause()
  await pause()
  while (ready && awaitsFace() && performance.now() < until) await pause()
}

function begin(): Promise<void> {
  const giveUp = () => {
    ready = false
    cancelAnimationFrame(frame)
    frame = 0
    // Without this class the pages show plain pictures and all of their text.
    document.documentElement.classList.remove('live')
  }
  observer = new IntersectionObserver(
    (changes) => {
      for (const c of changes) {
        const e = byElement.get(c.target)
        if (e) {
          e.near = c.isIntersecting
          e.stale = true
        }
      }
    },
    { rootMargin: '10% 0px' },
  )
  addEventListener('pointermove', follow, { passive: true })
  addEventListener('resize', () => entries.forEach((e) => e.refresh()))
  try {
    prepare(giveUp)
  } catch {
    giveUp()
    return Promise.resolve()
  }
  ready = true
  run()
  return firstFace()
}

/** Can this page draw at all? False once drawing failed, so components can use plain pictures. */
export const isLive = () => document.documentElement.classList.contains('live')

/** Puts a scene on a canvas. `most` limits its canvas pixels. Returns how to take it off again. */
export function show(canvas: HTMLCanvasElement, scene: Scene, most = 2.6e6): () => void {
  if (!isLive()) return () => {}
  void start()
  const entry: Entry = {
    canvas,
    scene,
    context: canvas.getContext('2d', { alpha: false })!,
    most,
    near: false,
    stale: true,
    turn: turns++,
    w: 0,
    h: 0,
    zoomed: 1,
    refresh() {
      entry.stale = true
    },
    draw: (o) => draw(entry.context, o, canvas.width / Math.max(1, entry.w), clock),
    pointer: () => {
      const r = canvas.getBoundingClientRect()
      return hand.dots.map((d) => [d[0] - r.left, d[1] - r.top, d[2], d[3]])
    },
  }
  entries.add(entry)
  byElement.set(canvas, entry)
  observer!.observe(canvas)
  run()
  return () => {
    entries.delete(entry)
    observer!.unobserve(canvas)
  }
}
