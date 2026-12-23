/**
 * The first moment of a visit: one line is drawn, it bends into the Senyum
 * smile, blinks, lets go, and becomes the many lines the rest of the page is
 * made of.
 */
import { SMILE } from '~/brand/paths'
import { EYES, HIGH, LOW, POINTS } from './smile'
import { calm, clamp, lerp } from './stage'

const INK = '#141412'
const PAPER = '#f4f4f1'
const HAIR = [210, 210, 205] as const
const DARK = [20, 20, 18] as const
/** When the eyes blink, in seconds. */
const BLINKS = [2.02, 4.1, 6.4, 8.9, 11]

const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
const out = (x: number) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x))
const part = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
const spring = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-5.6 * t) * Math.cos(9.5 * t))

/** The line, the smile, and the smile letting go. */
function drawSmile(c: CanvasRenderingContext2D, W: number, H: number, t: number, x: number) {
  const s = Math.min(W * 0.36, H * 0.26, 220) / 219
  const back = inOut(part(x, 0, 0.42))
  const drawn = inOut(part(t, 0, 0.8))
  const pull = inOut(part(t, 0.78, 1.32))
  const bent = spring(t - 1.2) * (1 - back)
  const wide = lerp(lerp(W * 1.02, 250 * s, pull), W * 1.04, back)
  const thick = lerp(lerp(2, 30 * s, pull * pull), 1.6, back)
  const sway = clamp(t - 1.2, 0, 9)

  c.save()
  c.translate(W / 2, H / 2)
  c.rotate(-0.16 * Math.sin(Math.min(sway, 2) * 7) * Math.exp(-sway * 4.2) * (1 - back))
  c.fillStyle = INK
  c.beginPath()
  const last = Math.max(1, Math.round(POINTS * drawn))
  const to = (rail: number[][], i: number, side: number) => {
    const u = i / POINTS
    const hum = Math.sin(u * 17 - t * 11) * 7 * (1 - drawn) * Math.sin(u * Math.PI)
    c.lineTo(lerp((u - 0.5) * wide, rail[i]![0]! * s, bent), lerp(hum + (side * thick) / 2, rail[i]![1]! * s, bent))
  }
  for (let i = 0; i <= last; i++) to(LOW(), i, 1)
  for (let i = last; i >= 0; i--) to(HIGH(), i, -1)
  c.closePath()
  c.fill()

  // Thin lines run out from the smile as it lands.
  for (let k = 0; k < 3; k++) {
    const p = part(t, 1.42 + k * 0.13, 2.5 + k * 0.13)
    if (!p || p === 1 || back) continue
    const grow = 1 + out(p) * (0.32 + k * 0.2)
    c.globalAlpha = 0.55 * (1 - p) ** 1.6
    c.lineWidth = 1.4
    c.strokeStyle = INK
    c.beginPath()
    for (const [a, b] of LOW()) c.lineTo(a! * s * grow, b! * s * grow + (grow - 1) * 26 * s)
    c.stroke()
  }
  c.globalAlpha = 1

  // The eyes hop up out of the line, look around while they wait, and blink.
  const idle = Math.max(0, t - 2.9)
  const look = Math.sin(idle * 1.7) * Math.min(1, idle) * 9 * s * (1 - back)
  const lid = Math.min(
    ...BLINKS.map((b) => {
      const q = part(t, b, b + 0.26)
      return q > 0 && q < 1 ? Math.abs(q * 2 - 1) : 1
    }),
  )
  const size = SMILE.eyeSize
  EYES.forEach(([ex, ey], k) => {
    const up = spring(t - 1.34 - k * 0.09)
    if (up <= 0) return
    const full = size * s * clamp(up * 1.05, 0, 1.12)
    const w = lerp(full, W * 0.52, back ** 2)
    const h = Math.max(1.6, lerp(full * lerp(0.07, 1, lid), 1.6, back))
    const x0 = lerp((ex + size / 2) * s + look, (k ? 1 : -1) * W * 0.26, back ** 2)
    const y0 = lerp(lerp(8 * s, (ey + size / 2) * s, up), 0, back)
    c.beginPath()
    c.roundRect(x0 - w / 2, y0 - h / 2, w, h, Math.min((SMILE.eyeRadius / size) * w, h / 2))
    c.fill()
  })
  c.restore()
}

/** Plucked: the one line opens into all of them. */
function drawLines(c: CanvasRenderingContext2D, W: number, H: number, x: number) {
  const gap = Math.max(15, H / 46)
  const many = Math.ceil(H / 2 / gap)
  for (let i = -many; i <= many; i++) {
    const far = Math.abs(i) / many
    const p = part(x, 0.42 + far * 0.1, 0.9 + far * 0.1)
    const go = inOut(p) * 0.45 + out(p) * 0.55
    const y = H / 2 + i * gap * go
    const height = 34 * Math.exp(-p * 4.2) * (1 - far * 0.45) + go * 7
    const tone = out(p * 1.4)
    c.globalAlpha = 1 - inOut(part(p, 0.3, 1))
    c.strokeStyle = `rgb(${DARK.map((v, n) => Math.round(lerp(v, HAIR[n]!, tone))).join()})`
    c.lineWidth = lerp(1.8, 1.3, tone)
    c.beginPath()
    for (let q = 0; q <= 60; q++) {
      const u = q / 60
      const shake = go < 0.02 ? Math.cos((x - 0.42) * 60) : 1
      c.lineTo(u * W, y + Math.sin(u * 5.2 + i * 0.12 + x * 15) * height * Math.sin(Math.PI * u) ** (1 - go) * shake)
    }
    c.stroke()
  }
  c.globalAlpha = 1
}

/** One moment. t: seconds since the line began. x: 0 to 1, how far it has let go. */
function draw(c: CanvasRenderingContext2D, W: number, H: number, t: number, x: number) {
  c.clearRect(0, 0, W, H)
  c.globalAlpha = 1 - part(x, 0.3, 0.55)
  c.fillStyle = PAPER
  c.fillRect(0, 0, W, H)
  c.globalAlpha = 1
  if (x < 0.42) drawSmile(c, W, H, t, x)
  else drawLines(c, W, H, x)
}

/**
 * Plays over the page and waits in the smile until `ready` settles, then calls
 * `open` as the page takes over. `brief` draws only the line, for a second page
 * in the same visit.
 */
export function greet(ready: Promise<unknown>, brief: boolean, open: () => void) {
  const settled = ready.catch(() => {})
  if (calm.matches) return void settled.then(open)

  const canvas = document.createElement('canvas')
  const c = canvas.getContext('2d')!
  canvas.className = 'loader'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.append(canvas)
  let W = 0
  let H = 0
  const size = () => {
    W = innerWidth
    H = innerHeight
    const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3e6 / (W * H)))
    canvas.width = W * k
    canvas.height = H * k
    c.setTransform(k, 0, 0, k, 0, 0)
  }
  size()
  addEventListener('resize', size)

  let isReady = false
  let opened = false
  let t = 0
  let x = 0
  let last = 0
  void settled.then(() => (isReady = true))
  const move = (now: number) => {
    // A slow device shows fewer frames, but never waits longer.
    const dt = Math.min(0.2, last ? (now - last) / 1000 : 0)
    last = now
    if (brief) {
      t = Math.min(0.8, t + dt * 1.4)
      if (isReady && t >= 0.8) x = Math.max(0.42, x)
    } else t += dt
    if (x || (!brief && isReady && t > 2.42)) x += dt / 1.45
    draw(c, W, H, t, x)
    if (x > 0.44 && !opened) {
      opened = true
      open()
    }
    if (x < 1) return void requestAnimationFrame(move)
    removeEventListener('resize', size)
    canvas.remove()
  }
  requestAnimationFrame(move)
}
