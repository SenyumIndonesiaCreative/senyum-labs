/** The Senyum smile as something that can bend: from a straight line to the logo's own curve. */
import { SMILE } from '~/brand/paths'
import { lerp } from './maths'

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
