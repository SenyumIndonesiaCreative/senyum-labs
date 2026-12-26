/** A pause this long, in milliseconds, means that the fingers have left the touchpad or the wheel. */
export const QUIET = 150
/** One picture needs this long to slide in. What a touchpad still sends in that time is only its own momentum. */
const GLIDE = 420
/** One notch of a mouse wheel is at least this much. A touchpad starts far smaller. */
const NOTCH = 80

/** What a turn of the wheel asks for: go to the next picture, or only lean towards it. */
export interface Lean {
  step: -1 | 0 | 1
  /** How far the picture follows, in pixels. */
  by: number
}

/**
 * Turns the wheel of a mouse, or two fingers on a touchpad, into steps of one picture.
 * A touchpad keeps sending for a second after the fingers have left, always a little less.
 * So after a step, only a new push counts: a pause, a stronger one, or another notch of a mouse wheel.
 */
export function scrollSteps() {
  let sum = 0
  let last = 0
  let heard = -Infinity
  let stepped = -Infinity
  let waiting = false
  return (delta: number, now: number, width: number): Lean => {
    const size = Math.abs(delta)
    const again = now - stepped > GLIDE && (size > Math.abs(last) * 1.5 + 4 || (size >= NOTCH && delta === last))
    // A busy page hears the momentum with gaps in it.
    const fading = now - heard < 400 && size < Math.abs(last) && delta * last > 0
    if (waiting ? again || (now - heard > QUIET && !fading) : now - heard > QUIET) {
      sum = 0
      waiting = false
    }
    heard = now
    last = delta
    if (waiting) return { step: 0, by: 0 }
    sum += delta
    if (size < NOTCH && Math.abs(sum) < Math.min(110, width * 0.18)) return { step: 0, by: sum }
    waiting = true
    stepped = now
    return { step: sum < 0 ? -1 : 1, by: 0 }
  }
}
