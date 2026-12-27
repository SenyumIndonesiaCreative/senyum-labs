/** The Senyum smile as something that can bend: from a straight line to the logo's own curve. */
import { SMILE } from '~/brand/paths'
import { clamp, lerp } from './maths'

export const POINTS = 72
const MIDDLE = 963.6
const TOP = 165

// The two edges of the mouth, taken from the logo, so the line lands exactly on the real smile.
const LOW_EDGE = 'M854.1 154L854.1 176C854.1 243.1 901.5 273.1 963.6 273.1C1026.8 273.1 1073 243.9 1073 176L1073 154'
const HIGH_EDGE = 'M916 154L916 172C916 203.7 933.5 216.4 963.7 216.4C995.2 216.4 1011.4 204.5 1011.4 172L1011.4 154'

/** Points spread evenly along a path of straight lines and curves. Only knows M, L and C. */
export function walk(d: string, count: number): number[][] {
  const fine: number[][] = []
  for (const [, kind, numbers] of d.matchAll(/([MLC])([^MLC]+)/g)) {
    const [ax, ay, bx, by, x, y] = numbers!.trim().split(/\s+/).map(Number) as [
      number,
      number,
      number,
      number,
      number,
      number,
    ]
    if (kind !== 'C') {
      fine.push([ax, ay])
      continue
    }
    const [fromX, fromY] = fine.at(-1)!
    for (let i = 1; i <= 96; i++) {
      const t = i / 96
      const s = 1 - t
      const on = (p: number, a: number, b: number, q: number) =>
        s ** 3 * p + 3 * s * s * t * a + 3 * s * t * t * b + t ** 3 * q
      fine.push([on(fromX!, ax, bx, x), on(fromY!, ay, by, y)])
    }
  }
  const far = [0]
  for (let i = 1; i < fine.length; i++) {
    far.push(far[i - 1]! + Math.hypot(fine[i]![0]! - fine[i - 1]![0]!, fine[i]![1]! - fine[i - 1]![1]!))
  }
  let next = 1
  return Array.from({ length: count + 1 }, (_, i) => {
    const goal = (far.at(-1)! * i) / count
    while (next < fine.length - 1 && far[next]! < goal) next++
    const part = (goal - far[next - 1]!) / (far[next]! - far[next - 1]!)
    return [0, 1].map((n) => lerp(fine[next - 1]![n]!, fine[next]![n]!, part))
  })
}

/** Points along an edge, seen from the middle of its shape. Worked out on first use. */
export function edge(d: string, x = MIDDLE, y = TOP): () => number[][] {
  let points: number[][] | undefined
  return () => (points ??= walk(d, POINTS).map((p) => [p[0]! - x, p[1]! - y]))
}
export const LOW = edge(LOW_EDGE)
export const HIGH = edge(HIGH_EDGE)
export const EYES = SMILE.eyes.map((e) => [e.x - MIDDLE, e.y - TOP] as const)

/** The mouth's outline. 0 is a straight line, 1 is the logo's smile, a little over 1 is a wider grin. */
export function mouth(bend: number): string {
  const at = (rail: number[][], i: number, side: number) => {
    const x = MIDDLE + lerp((i / POINTS - 0.5) * 196, rail[i]![0]!, bend)
    const y = TOP + lerp(46 + side * 21, rail[i]![1]!, bend)
    return `${x.toFixed(1)} ${y.toFixed(1)}`
  }
  const low = LOW().map((_, i) => at(LOW(), i, 1))
  const high = HIGH().map((_, i) => at(HIGH(), POINTS - i, -1))
  return `M${low.join('L')}L${high.join('L')}Z`
}

/** Only the lower edge of the smile, for the thin lines it sends out. */
export const rim = LOW_EDGE

// The edges of the letter u, around its own middle. The smile bends into them point by point.
export const U = { x: 1020.2, y: 211 }
export const LOW_U = edge(
  'M927.9 115.6L927.9 227C927.9 270.2 948.9 307.1 996.3 307.1C1043.2 307.1 1058.1 275.1 1060.1 233.3L1069.4 235.4C1060.8 261.7 1059 274.5 1061.3 302L1118.5 302C1113.8 276.4 1112.4 264.4 1112.4 238L1112.4 115.6',
  U.x,
  U.y,
)
/** The same edge without the small foot of the u, which grows only at the very end. */
export const LOW_U_ROUND = edge(
  'M927.9 115.6L927.9 222C927.9 274 956 307.1 1010 307.1C1072 307.1 1112.4 286 1112.4 232L1112.4 115.6',
  U.x,
  U.y,
)
export const HIGH_U = edge(
  'M988 115.6L988 222C988 242.2 994.7 259.6 1017.8 259.6C1046 259.6 1052.2 233.2 1052.2 210L1052.2 115.6',
  U.x,
  U.y,
)
/** Where the eyes end: the two tips of the u. */
export const TIPS = [
  { x: 957.95 - U.x, y: 145.6 - U.y },
  { x: 1082.3 - U.x, y: 145.6 - U.y },
] as const
/** Inside the word, the smile is as wide as the u. */
export const IN_WORD = { k: 0.84, down: 5 } as const

/** The u on its way between the smile, 0, and the letter, 1: the outline of its mouth, and where its eyes are. */
export function smilingU(u: number, lid = 1) {
  const { k, down } = IN_WORD
  const foot = clamp((u - 0.72) / 0.28)
  const at = (smile: number[], letter: number[]) =>
    `${(U.x + lerp(smile[0]! * k, letter[0]!, u)).toFixed(1)} ${(U.y + lerp(smile[1]! * k + down, letter[1]!, u)).toFixed(1)}`
  const low = LOW().map((p, i) => {
    const [round, whole] = [LOW_U_ROUND()[i]!, LOW_U()[i]!]
    return at(p, [lerp(round[0]!, whole[0]!, foot), lerp(round[1]!, whole[1]!, foot)])
  })
  const high = HIGH().map((p, i) => at(p, HIGH_U()[i]!))
  const size = SMILE.eyeSize
  const eyes = EYES.map(([x, y], n) => {
    const w = lerp(size * k, 60, u)
    const h = w * lerp(0.08, 1, lid)
    const middle = lerp((y + size / 2) * k + down, TIPS[n]!.y, u) - Math.sin(Math.PI * clamp(u)) * 16
    return {
      x: U.x + lerp((x + size / 2) * k, TIPS[n]!.x, u) - w / 2,
      y: U.y + middle - h / 2,
      width: w,
      height: h,
      rx: Math.max(0, Math.min((SMILE.eyeRadius / size) * w * (1 - u * u), h / 2)),
    }
  })
  return { mouth: `M${low.join('L')}L${high.reverse().join('L')}Z`, eyes }
}
