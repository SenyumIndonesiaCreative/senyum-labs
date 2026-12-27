/**
 * One drawing loop for the whole site. Canvases join when their component
 * appears, and only those on screen are drawn.
 */
import { awaitsFace, draw, flush, prepare, renew, type Drawing } from './engine'
import { clamp, lerp, span } from './maths'

export { clamp, lerp, span }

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
  /** Its picture is wrong or missing, so it goes first. */
  stale: boolean
  /** It asked for a drawing and there was no time left. */
  owed: boolean
  /** Something in it is moving right now. */
  busy: boolean
  /** Its lines follow the pointer, so the stage has to know where it is. */
  led: boolean
  /** Its size is known. From then on, the browser says when that changes. */
  sized: boolean
  turn: number
  /** Which of its resting turns it had last. */
  beat: number
  /** When it was last drawn. */
  drawn: number
  left: number
  top: number
}

/** How many pixels are drawn in a second to begin with. Whatever doesn't fit waits for the next frame. */
const PIXELS = 130e6
/** Every drawing also costs something of its own, about as much as this many pixels. */
const EACH = 5e4
/** Drawings larger than this fill the page, so they never wait. */
const LARGE = 1e6

const entries = new Set<Entry>()
let ready = false
let started: Promise<void> | undefined
let frame = 0
let last = 0
let clock = 0
let frames = 0
let turns = 0
let slow = 0
let quick = 0
let drops = 0
let quality = 1
/** How much this device can draw in a frame without holding up the page. */
let strength = 1
/** Seconds between two drawings of something that rests. */
let rest = 0.05
let forgiveUntil = Infinity
let scrolled = 0
let pace = 0
let hushed = 0
/** Lets everything that rests hold still for a moment, in seconds, so that a movement gets all of the device. */
export const hush = (time: number) => void (hushed = clock + time)
/** How fast the page scrolls down, in pixels per millisecond, a little smoothed. */
export const scrollPace = () => pace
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
/** Where the pointer was last seen in the window, if it was. */
export const pointerAt = () => (hand.x > -900 ? { x: hand.x, y: hand.y } : undefined)
/** This device can hardly keep up with the drawings. */
export const isStrained = () => quality < 1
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
  if (w !== e.w || h !== e.h) e.stale = true
  e.w = w
  e.h = h
  e.sized = true
}

/** Where the page is, as read once at the start of a frame. Asking the browser again may make it measure everything. */
export const pageY = () => scrolled
let tall = 0
/** How high the window is. `innerHeight` itself makes the browser measure everything, too. */
export const windowHigh = () => (tall ||= innerHeight)
if (typeof window !== 'undefined') addEventListener('resize', () => (tall = 0))

function locate(e: Entry) {
  const r = e.canvas.getBoundingClientRect()
  e.left = r.left
  e.top = r.top
}

function paint(e: Entry) {
  const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(e.most / Math.max(1, e.w * e.h))) * quality * e.zoomed
  const W = Math.round(e.w * k)
  const H = Math.round(e.h * k)
  if (e.canvas.width !== W || e.canvas.height !== H) {
    e.canvas.width = W
    e.canvas.height = H
  }
  e.stale = e.owed = false
  e.drawn = clock
  e.scene.paint(e)
  return W * H
}

/** With many drawings on the screen, resting ones take longer turns, and the ones far away give their memory back. */
function spare() {
  let near = 0
  for (const e of entries) {
    if (e.near) near++
    else if (e.canvas.width > 1) {
      const r = e.canvas.getBoundingClientRect()
      if (r.bottom < -innerHeight || r.top > innerHeight * 2) e.canvas.width = e.canvas.height = 1
    }
  }
  rest = Math.max(3, Math.ceil(near / 7)) / 60
}

function step(dt: number) {
  if (++frames % 30 === 0) spare()
  trail(dt)
  // Nothing shows through the greeting yet, so the device can keep its strength for that.
  const covered = document.documentElement.classList.contains('arriving')
  const near = [...entries].filter((e) => e.near)
  for (const e of near) {
    if (!e.sized) fit(e)
    if (hand.moving && e.led) locate(e)
  }
  const due = near.filter((e) => {
    if (!e.w || !e.h) return false
    e.busy = e.scene.step(dt, e)
    if (covered) {
      e.stale = true
      return false
    }
    // Resting drawings take turns. While the page flies past or someone steps forward, nobody sees them ripple.
    const beat = Math.floor(clock / rest + e.turn * 0.618)
    const turn = beat !== e.beat && !calm.matches && Math.abs(pace) < 0.4 && clock > hushed
    e.beat = beat
    e.owed ||= e.busy || turn
    return e.stale || e.owed
  })
  // Missing pictures first, then whatever moves, then whoever has waited longest, for as long as this frame has time.
  due.sort((a, b) => Number(b.stale) - Number(a.stale) || Number(b.busy) - Number(a.busy) || a.drawn - b.drawn)
  let left = Math.min(dt, 1 / 30) * PIXELS * strength
  let waiting = 0
  for (const e of due) {
    const large = e.w * e.h * Math.min(devicePixelRatio, 2) ** 2 > LARGE
    if (large || left > (e.stale ? -2e6 : 0)) {
      const pixels = paint(e)
      if (!large) left -= pixels + EACH
    } else waiting++
  }
  if (waiting) strength = Math.min(2, strength + 0.01)
  flush()
}

function loop(now: number) {
  frame = entries.size ? requestAnimationFrame(loop) : 0
  const gap = now - last
  const dt = Math.min(0.05, gap / 1000 || 0.016)
  last = now
  if (!calm.matches) clock += dt
  const y = scrollY
  pace += (clamp((y - scrolled) / Math.max(gap, 4), -4, 4) - pace) * (1 - Math.exp(-dt * 7))
  if (Math.abs(pace) < 0.002) pace = 0
  scrolled = y
  // If this device can't keep up, the drawings wait, never the page. If that isn't enough, they lose some sharpness.
  if (gap < 200) {
    if (gap > 21) strength = Math.max(0.4, strength * 0.9)
    slow = gap > 21 ? slow + 1 : Math.max(0, slow - 0.5)
    if (slow > 45 && strength < 0.5 && quality > 0.6 && now > forgiveUntil) {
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
  step(dt)
  // These only write, so they come last.
  followers.forEach((f) => f(Math.max(dt, 0.004)))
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
let sizes: ResizeObserver | undefined
const byElement = new WeakMap<Element, Entry>()

const canTry = () => typeof WebGLRenderingContext !== 'undefined'

/** Gets the drawing ready. Settles when it can draw, or when it is clear that it can't. */
export function start(): Promise<void> {
  return (started ??= canTry() ? begin() : Promise.resolve())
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

/** Without this class the pages show plain pictures and all of their text. */
function setLive(live: boolean) {
  if (live === isLive()) return
  document.documentElement.classList.toggle('live', live)
  watchers.forEach((tell) => tell())
}

/** How often it tries to get the graphics card back before the pages turn plain. */
const TRIES = 4
let tries = 0
/** Which attempt this is. When another one starts, the older one stops. */
let attempt = 0
let retry: ReturnType<typeof setTimeout> | undefined

/**
 * A phone takes the graphics card away whenever it likes, most of all while another
 * app is in front. The drawings stay as they are for that moment, and go on afterwards.
 */
function lost() {
  ready = false
  cancelAnimationFrame(frame)
  frame = tries = 0
  attempt++
  clearTimeout(retry)
  retry = setTimeout(again, 60)
}

/** The opening is a tall scroll with drawings and a short page without. That can't change under someone's hands. */
const mayTurnLive = () => isLive() || scrollY < 10 || !document.querySelector('.story')

/** Starts over. In the background nobody would see it, and the device would refuse. */
async function again() {
  clearTimeout(retry)
  if (ready || document.hidden) return
  const mine = ++attempt
  try {
    prepare(lost)
  } catch {
    if (++tries < TRIES) retry = setTimeout(again, 500 * tries)
    else setLive(false)
    return
  }
  await renew()
  if (mine !== attempt || !mayTurnLive()) return
  ready = true
  setLive(true)
  entries.forEach((e) => e.refresh())
  run()
}

function begin(): Promise<void> {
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
  // The browser tells which sizes changed, right after it measured them anyway. Asking in every frame would cost a measurement.
  sizes = new ResizeObserver((changes) => {
    for (const c of changes) {
      const e = byElement.get(c.target)
      if (e) fit(e)
    }
  })
  addEventListener('pointermove', follow, { passive: true })
  addEventListener('resize', () => entries.forEach((e) => e.refresh()))
  document.addEventListener('visibilitychange', () => {
    tries = 0
    void again()
  })
  try {
    prepare(lost)
  } catch {
    setLive(false)
    return Promise.resolve()
  }
  if (!mayTurnLive()) return Promise.resolve()
  ready = true
  setLive(true)
  run()
  return firstFace()
}

/** Can this page draw at all? False once drawing failed, so components can use plain pictures. */
export const isLive = () => document.documentElement.classList.contains('live')
/** Is it drawing right now? Not while the device has taken the graphics card away for a moment. */
export const isDrawing = () => ready

const watchers = new Set<() => void>()
/** Calls back when drawing stops working, and when it works again. */
export function onLiveChange(tell: () => void): () => void {
  watchers.add(tell)
  return () => void watchers.delete(tell)
}

/** Puts a scene on a canvas. `most` limits its canvas pixels. Returns how to take it off again. */
export function show(canvas: HTMLCanvasElement, scene: Scene, most = 2.6e6): () => void {
  if (!canTry()) return () => {}
  void start()
  const entry: Entry = {
    canvas,
    scene,
    context: canvas.getContext('2d', { alpha: false })!,
    most,
    near: false,
    stale: true,
    owed: false,
    busy: false,
    led: false,
    sized: false,
    turn: turns++,
    beat: 0,
    drawn: 0,
    left: 0,
    top: 0,
    w: 0,
    h: 0,
    zoomed: 1,
    refresh() {
      entry.stale = true
    },
    draw: (o) => draw(entry.context, o, canvas.width / Math.max(1, entry.w), clock),
    pointer() {
      if (!hand.moving) return []
      if (!entry.led) locate(entry)
      entry.led = true
      return hand.dots.map((d) => [d[0] - entry.left, d[1] - entry.top, d[2], d[3]])
    },
  }
  // The visible canvas can be emptied in the same way, and would come back black.
  const wiped = () => {
    entry.context.fillStyle = '#f4f4f1'
    entry.context.fillRect(0, 0, canvas.width, canvas.height)
    entry.stale = true
  }
  canvas.addEventListener('contextrestored', wiped)
  entries.add(entry)
  byElement.set(canvas, entry)
  observer!.observe(canvas)
  sizes!.observe(canvas)
  run()
  return () => {
    canvas.removeEventListener('contextrestored', wiped)
    entries.delete(entry)
    observer!.unobserve(canvas)
    sizes!.unobserve(canvas)
  }
}
