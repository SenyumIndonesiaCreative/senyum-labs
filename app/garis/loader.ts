/**
 * The first moment of a visit: one line is drawn, it bends into the Senyum
 * smile and blinks. The smile becomes the "u", lines grow into the rest of the
 * logo, and the logo glides to its place in the header while its corner lines
 * open into the many lines the rest of the page is made of.
 *
 * It knows nothing about the page, because it plays in a worker where it can:
 * there it can start before the app has loaded, and nothing holds it up.
 * greet.ts is the page's side of it.
 */
import { LETTERS, SMILE } from '~/brand/paths'
import { edge, EYES, HIGH, LOW, POINTS } from './smile'
import { clamp, lerp } from './maths'

const INK = '#141412'
const PAPER = '#f4f4f1'
const HAIR = [210, 210, 205] as const
const DARK = [20, 20, 18] as const

/** The logo's own size, and how much of it the header shows. Same units as brand/paths. */
const LOGO = { wide: 1754.4, high: 544.4, inHeader: { edge: 56, high: 438 } }
/** The two corner lines around the logo: where they turn, and which way they run. */
const CORNERS = [
  { x: 1, y: 1.2, way: 1 },
  { x: 1753.4, y: 543.1, way: -1 },
] as const

// In seconds.
/** When the smile starts to become the logo. */
const FORM = 2.26
/** The same moment in the short greeting, where the line becomes the logo at once. */
const FORM_BRIEF = 1.3
/** How long the logo takes to grow. */
const GROWS = 1.12
/** How long the whole logo stands still before it goes. */
const READ = 0.42
// Along the way out, from 0 to 1.
/** When the page shows. */
const OPEN = 0.44
/** When the logo reaches the header. */
const LAND = 0.64

const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
const out = (x: number) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x))
const part = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
const spring = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-5.6 * t) * Math.cos(9.5 * t))

// The edges of the letter u, around its own middle. The smile bends into them point by point.
const U = { x: 1020.2, y: 211 }
const LOW_U = edge(
  'M927.9 115.6L927.9 227C927.9 270.2 948.9 307.1 996.3 307.1C1043.2 307.1 1058.1 275.1 1060.1 233.3L1069.4 235.4C1060.8 261.7 1059 274.5 1061.3 302L1118.5 302C1113.8 276.4 1112.4 264.4 1112.4 238L1112.4 115.6',
  U.x,
  U.y,
)
/** The same edge without the small foot of the u, which grows only at the very end. */
const LOW_U_ROUND = edge(
  'M927.9 115.6L927.9 222C927.9 274 956 307.1 1010 307.1C1072 307.1 1112.4 286 1112.4 232L1112.4 115.6',
  U.x,
  U.y,
)
const HIGH_U = edge(
  'M988 115.6L988 222C988 242.2 994.7 259.6 1017.8 259.6C1046 259.6 1052.2 233.2 1052.2 210L1052.2 115.6',
  U.x,
  U.y,
)
/** Where the eyes end: the two tips of the u. */
const TIPS = [
  { x: 957.95 - U.x, y: 145.6 - U.y },
  { x: 1082.3 - U.x, y: 145.6 - U.y },
] as const

/** One letter, and how its lines run: from which side, how far apart, and how late. */
interface Letter {
  shape: Path2D
  box: readonly [left: number, top: number, right: number, bottom: number]
  way: 1 | -1
  gap: number
  late: number
}
function letters(): { u: Letter; rest: Letter[] } {
  const letter = (
    key: keyof typeof LETTERS,
    box: Letter['box'],
    way: Letter['way'],
    late: number,
    gap = 25,
  ): Letter => ({ shape: new Path2D(LETTERS[key]), box, way, gap, late })
  return {
    u: letter('u', [927, 115, 1119, 308], 1, 0),
    // They grow outwards from the u, on both sides.
    rest: [
      letter('y', [710, 115, 899, 369], -1, 0.06),
      letter('m', [1147, 110, 1432, 302], 1, 0.1),
      letter('n', [504, 110, 692, 302], -1, 0.18),
      letter('e', [290, 110, 481, 308], -1, 0.28),
      letter('S', [59, 59, 270, 308], -1, 0.38),
      letter('labs', [1224, 329, 1691, 491], 1, 0.46, 13),
    ],
  }
}

/** A place for the logo: its left top corner, and the size of one of its units. */
export interface Place {
  x: number
  y: number
  k: number
}

/** One moment of the greeting. */
interface Moment {
  /** Seconds since the line began. */
  t: number
  /** From 0 to 1, how far the greeting has let go. */
  x: number
  /** Seconds the page is late. */
  late: number
  /** The short greeting: the line becomes the logo without the smile. */
  brief: boolean
  /** The logo's place in the header, or null when there is none to go to. */
  to: Place | null
  /** The header shows its own logo again. */
  home: boolean
}

type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

/** A letter made of lines, which run through it and swell until they touch. 0 is nothing, 1 is solid. */
function weave(c: Pen, { shape, box, way, gap }: Letter, grown: number, t: number) {
  if (grown <= 0) return
  // Only the "e" has a hole that needs this rule. For the others it changes nothing.
  if (grown >= 1) return c.fill(shape, 'evenodd')
  const [left, top, right, bottom] = box
  const run = (right - left) * out(part(grown, 0, 0.75))
  const start = way > 0 ? left : right
  const sway = gap * 0.42 * (1 - inOut(grown))
  c.save()
  c.clip(shape, 'evenodd')
  c.lineWidth = lerp(gap * 0.09, gap * 1.14, inOut(part(grown, 0.12, 1)))
  c.beginPath()
  for (let y = top - gap / 2; y < bottom + gap; y += gap) {
    for (let i = 0; i <= 12; i++) {
      const x = start + (way * run * i) / 12
      const at = y + Math.sin(x * 0.021 + y * 0.012 - t * 5) * sway
      if (i) c.lineTo(x, at)
      else c.moveTo(x, at)
    }
  }
  c.stroke()
  c.restore()
}

/** The corner lines. As the logo leaves, they straighten into one line across the screen. */
function drawCorners(c: Pen, W: number, H: number, logo: Place, grown: number, x: number) {
  if (grown <= 0) return
  const open = inOut(part(x, 0, 0.42))
  c.strokeStyle = INK
  c.lineWidth = lerp(Math.max(1.3, 2.4 * logo.k), 1.8, open)
  for (const { x: cx, y: cy, way } of CORNERS) {
    const X = logo.x + cx * logo.k
    const Y = lerp(logo.y + cy * logo.k, H / 2, open)
    const [near, far] = way > 0 ? [0, W] : [W, 0]
    const side = lerp(X, near, open)
    c.beginPath()
    c.moveTo(side, Y + way * 107.2 * logo.k * grown * (1 - open))
    c.lineTo(side, Y)
    c.lineTo(lerp(X + way * 113.9 * logo.k * grown, far, open), Y)
    c.stroke()
  }
}

/** Plucked: the one line opens into all of them. */
function drawLines(c: Pen, W: number, H: number, x: number) {
  const gap = Math.max(15, H / 46)
  const many = Math.ceil(H / 2 / gap)
  for (let i = -many; i <= many; i++) {
    const far = Math.abs(i) / many
    const p = part(x, 0.42 + far * 0.1, 0.9 + far * 0.1)
    const go = inOut(p) * 0.45 + out(p) * 0.55
    const y = H / 2 + i * gap * go
    const height = (34 * Math.exp(-p * 4.2) * (1 - far * 0.45) + go * 7) * inOut(part(x, 0.42, 0.49))
    const tone = out(p * 1.4)
    c.globalAlpha = 1 - inOut(part(p, 0.3, 1))
    c.strokeStyle = `rgb(${DARK.map((v, n) => Math.round(lerp(v, HAIR[n]!, tone))).join()})`
    c.lineWidth = lerp(1.8, 1.3, tone)
    c.beginPath()
    for (let q = 0; q <= 60; q++) {
      const u = q / 60
      c.lineTo(u * W, y + Math.sin(u * 5.2 + i * 0.12 + x * 15) * height * Math.sin(Math.PI * u) ** (1 - go))
    }
    c.stroke()
  }
  c.globalAlpha = 1
}

/** The line, the smile and the u, which are one shape. */
function drawFace(c: Pen, W: number, at: Place, z: number, s: number, turn: number, grin: number, now: Moment) {
  const { t, brief } = now
  const drawn = inOut(part(t, 0, 0.8))
  const pull = inOut(part(t, 0.78, 1.32))
  const bent = brief ? inOut(part(t, 1.02, 1.5)) : spring(t - 1.2)
  const sway = clamp(t - 1.2, 0, 9)
  const u = turn * (1 - grin)
  const foot = inOut(part(u, 0.72, 1))
  const wide = lerp(W * 1.02, brief ? 184 * z : 250 * s, pull)
  const thick = lerp(2, brief ? 56 * z : 30 * s, pull * pull)
  // Inside the word, the smile is as wide as the u.
  const fit = turn < 1 ? { k: 1, down: 0 } : { k: 0.84, down: 5 }

  c.save()
  c.translate(at.x, at.y)
  if (!brief) c.rotate(-0.16 * Math.sin(Math.min(sway, 2) * 7) * Math.exp(-sway * 4.2) * (1 - turn))
  const to = (smile: number[], letter: number[], i: number, side: number) => {
    const q = i / POINTS
    const hum = Math.sin(q * 17 - t * 11) * 7 * (1 - drawn) * Math.sin(q * Math.PI)
    const x = lerp(smile[0]! * fit.k, letter[0]!, u) * z
    const y = lerp(smile[1]! * fit.k + fit.down, letter[1]!, u) * z
    c.lineTo(lerp((q - 0.5) * wide, x, bent), lerp(hum + (side * thick) / 2, y, bent))
  }
  const last = Math.max(1, Math.round(POINTS * drawn))
  c.beginPath()
  for (let i = 0; i <= last; i++) {
    const round = LOW_U_ROUND()[i]!
    const whole = LOW_U()[i]!
    to(LOW()[i]!, [lerp(round[0]!, whole[0]!, foot), lerp(round[1]!, whole[1]!, foot)], i, 1)
  }
  for (let i = last; i >= 0; i--) to(HIGH()[i]!, HIGH_U()[i]!, i, -1)
  c.closePath()
  c.fill()

  // Thin lines run out from the smile as it lands.
  for (let n = 0; n < 3 && turn < 1; n++) {
    const p = part(t, 1.42 + n * 0.13, 2.5 + n * 0.13)
    if (!p || p === 1) continue
    const grow = 1 + out(p) * (0.32 + n * 0.2)
    c.globalAlpha = 0.55 * (1 - p) ** 1.6 * (1 - turn)
    c.lineWidth = 1.4
    c.beginPath()
    for (const [a, b] of LOW()) c.lineTo(a! * z * grow, b! * z * grow + (grow - 1) * 26 * z)
    c.stroke()
  }
  c.globalAlpha = 1

  // The eyes hop up out of the line and blink. Then they settle on the smile and become the tips of the u.
  const blink = part(t, 2.02, 2.28)
  const lid = blink > 0 && blink < 1 ? Math.abs(blink * 2 - 1) : 1
  const size = SMILE.eyeSize
  if (!brief || grin) {
    EYES.forEach(([ex, ey], n) => {
      const up = turn === 1 ? 1 : spring(t - 1.34 - n * 0.09)
      if (up <= 0) return
      const tip = TIPS[n]!
      const w = lerp(size * fit.k, 60, u) * z * clamp(up * 1.05, 0, 1.12)
      const h = Math.max(1.6, w * lerp(0.07, 1, lid))
      const x = lerp((ex + size / 2) * fit.k, tip.x, u) * z
      const rest = lerp((ey + size / 2) * fit.k + fit.down, tip.y, u) * z
      const y = lerp(8 * z, rest, up) - Math.sin(Math.PI * turn) * 16 * z
      c.beginPath()
      c.roundRect(x - w / 2, y - h / 2, w, h, Math.min((SMILE.eyeRadius / size) * w * (1 - u * u), h / 2))
      c.fill()
    })
  }
  c.restore()
}

/** The logo grows out of the smile, and then goes to the header or melts back into lines. */
function drawLogo(c: Pen, W: number, H: number, logo: Place, { u, rest }: ReturnType<typeof letters>, now: Moment) {
  const { t, x, late, brief, to, home } = now
  const since = t - (brief ? FORM_BRIEF : FORM)
  const turn = brief ? 1 : inOut(part(since, 0, 0.62))
  const fly = to ? inOut(part(x, 0.05, LAND)) : 0
  const solid = to ? 1 : 1 - part(x, 0.12, 0.5)
  if (home || solid <= 0) return

  // While the page is late, a slow wave runs through the letters, and now and then the u smiles again.
  const idle = clamp(late / 0.8) * (1 - part(x, 0, 0.16))
  const beam = late % 3.4
  const grin = idle * inOut(part(beam, 1.2, 1.6)) * (1 - inOut(part(beam, 2.5, 2.9)))

  const k = logo.k * (to ? to.k / logo.k : 1) ** fly
  const left = lerp(logo.x, to?.x ?? logo.x, fly)
  const top = lerp(logo.y, to?.y ?? logo.y, fly)
  // The smile starts in the middle of the screen, and ends where the u belongs.
  const s = Math.min(W * 0.36, H * 0.26, 220) / 219
  const go = brief ? inOut(part(t, 0.78, 1.32)) : turn
  const z = brief ? k : s * (k / s) ** turn
  const face = { x: lerp(W / 2, left + U.x * k, go), y: lerp(H / 2, top + U.y * k, go), k: z }

  c.fillStyle = c.strokeStyle = INK
  // Once the shape is the u exactly, the letter itself takes over.
  const isLetter = since > 0.65 && !grin
  if (since > 0) {
    c.save()
    c.translate(face.x - U.x * z, face.y - U.y * z)
    c.scale(z, z)
    for (const l of rest) {
      const wave = idle * Math.max(0, Math.sin(late * 2.6 - (l.box[0] - 60) * 0.0032)) ** 2 * 0.5
      weave(c, l, Math.min(part(since, l.late, l.late + 0.6), solid, 1 - wave), t + late)
    }
    if (isLetter) weave(c, u, solid, t)
    c.restore()
  }
  if (!isLetter) drawFace(c, W, face, z, s, turn, grin, now)
}

/** The logo's place when it is as high as `r`, which is where the header shows it. */
export function placeIn(r: { left: number; top: number; height: number }): Place {
  const k = r.height / LOGO.inHeader.high
  const rim = LOGO.inHeader.edge * k
  return { k, x: r.left - rim, y: r.top - rim }
}

/** The size of the window, in CSS pixels, and how many real pixels each of those has. */
export interface Screen {
  w: number
  h: number
  ratio: number
}

/**
 * What the greeting tells the page: the whole logo has been seen, the page may
 * show, the logo is in the header, and there is nothing left to see.
 */
export type News = 'whole' | 'open' | 'landed' | 'over'

/** What the page tells the greeting. */
export interface Hand {
  /** The logo may leave: to the header, or nowhere when that is out of sight. */
  go(to: Place | null): void
  /** The header's own logo shows, so this one can stop. */
  home(): void
  /** A click, a key or a scroll means: let me in. */
  rush(): void
  resize(screen: Screen, to: Place | null): void
}

export interface Greeting {
  screen: Screen
  /** Skips the smile, for another page in the same visit. */
  brief: boolean
  /** The visitor asked for less movement: there is only the logo, until the page is there. */
  calm: boolean
}

/** Plays the greeting on a canvas, and waits in the logo until it may go. */
export function play(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  { screen, brief, calm }: Greeting,
  tell: (news: News) => void,
): Hand {
  const c = canvas.getContext('2d') as Pen
  const all = letters()
  const now: Moment = { t: 0, x: 0, late: 0, brief, to: null, home: false }
  let W = 0
  let H = 0
  const size = ({ w, h, ratio }: Screen) => {
    W = w
    H = h
    const k = Math.min(ratio || 1, 2, Math.sqrt(3e6 / (W * H)))
    canvas.width = W * k
    canvas.height = H * k
    c.setTransform(k, 0, 0, k, 0, 0)
  }
  const draw = () => {
    const { t, x } = now
    c.clearRect(0, 0, W, H)
    c.globalAlpha = 1 - part(x, 0.3, 0.55)
    c.fillStyle = PAPER
    c.fillRect(0, 0, W, H)
    c.globalAlpha = 1
    const k = Math.min(W * 0.82, H * 1.5, 680) / LOGO.wide
    const logo = { k, x: (W - LOGO.wide * k) / 2, y: (H - LOGO.high * k) / 2 }
    const since = t - (brief ? FORM_BRIEF : FORM)
    if (x < 0.42) drawCorners(c, W, H, logo, inOut(part(since, 0.5, 1.05)), x)
    else drawLines(c, W, H, x)
    drawLogo(c, W, H, logo, all, now)
  }
  size(screen)

  let hurry = 1
  let last = 0
  const told = new Set<News>()
  const once = (news: News) => {
    if (told.has(news)) return
    told.add(news)
    tell(news)
  }
  const pace = brief ? 1.9 : 1
  const whole = (brief ? FORM_BRIEF : FORM) + GROWS + READ * pace
  const move = (time: number) => {
    // A slow device shows fewer frames, but never waits longer.
    const dt = Math.min(0.2, last ? (time - last) / 1000 : 0) * hurry
    last = time
    now.t += dt * pace
    if (now.x) now.x += dt / (brief ? 1.1 : 1.45)
    else if (now.t > whole) {
      if (told.has('whole')) now.late += dt
      once('whole')
    }
    if (now.x > OPEN) once('open')
    if (now.x >= LAND) once('landed')
    draw()
    if (now.x < 1) requestAnimationFrame(move)
    else once('over')
  }
  if (calm) {
    now.t = 99
    draw()
    once('whole')
  } else requestAnimationFrame(move)

  return {
    go(to) {
      now.to = to
      now.x = 1e-6
      if (calm) {
        once('open')
        once('over')
      }
    },
    home() {
      now.home = true
    },
    rush() {
      hurry = 2.4
    },
    resize(to, place) {
      size(to)
      if (now.to) now.to = place ?? now.to
      // An empty canvas would show for a moment otherwise.
      draw()
    },
  }
}
