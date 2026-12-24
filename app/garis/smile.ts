/** The Senyum smile as something that can bend: from a straight line to the logo's own curve. */
import { SMILE } from '~/brand/paths'
import { lerp } from './stage'

export const POINTS = 72
const MIDDLE = 963.6
const TOP = 165

// The two edges of the mouth, taken from the logo, so the line lands exactly on the real smile.
const LOW_EDGE = 'M854.1 154L854.1 176C854.1 243.1 901.5 273.1 963.6 273.1C1026.8 273.1 1073 243.9 1073 176L1073 154'
const HIGH_EDGE = 'M916 154L916 172C916 203.7 933.5 216.4 963.7 216.4C995.2 216.4 1011.4 204.5 1011.4 172L1011.4 154'

/** Points along an edge, seen from the middle of its shape. Measured on first use, in the browser. */
export function edge(d: string, x = MIDDLE, y = TOP): () => number[][] {
  let points: number[][] | undefined
  return () => {
    if (points) return points
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', d)
    const length = path.getTotalLength()
    points = Array.from({ length: POINTS + 1 }, (_, i) => {
      const p = path.getPointAtLength((length * i) / POINTS)
      return [p.x - x, p.y - y]
    })
    return points
  }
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
