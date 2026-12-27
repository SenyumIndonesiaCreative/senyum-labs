import { describe, expect, it } from 'vitest'
import { doubleTaps } from '~/lib/double-tap'

/** Presses and lets go, and says whether that made two taps. */
const tap = (taps: ReturnType<typeof doubleTaps>, at: number, x = 100, y = 100, { long = 60, slip = 0 } = {}) => {
  taps.down({ x, y, at })
  return taps.up({ x: x + slip, y, at: at + long })
}

describe('two taps on a picture', () => {
  it('count when they are quick and on one spot', () => {
    const taps = doubleTaps()
    expect(tap(taps, 0)).toBe(false)
    expect(tap(taps, 200, 112, 95)).toBe(true)
  })

  it('don’t count when they are slow, or far apart', () => {
    const slow = doubleTaps()
    tap(slow, 0)
    expect(tap(slow, 700)).toBe(false)
    const apart = doubleTaps()
    tap(apart, 0)
    expect(tap(apart, 200, 220)).toBe(false)
  })

  it('are never two swipes, or a tap and a hold', () => {
    const swipes = doubleTaps()
    tap(swipes, 0, 100, 100, { slip: 60 })
    expect(tap(swipes, 200, 100, 100, { slip: 60 })).toBe(false)
    const hold = doubleTaps()
    tap(hold, 0)
    expect(tap(hold, 200, 100, 100, { long: 900 })).toBe(false)
  })

  it('start over after each pair, so that four quick taps are two pairs', () => {
    const taps = doubleTaps()
    expect([0, 180, 360, 540].map((at) => tap(taps, at))).toEqual([false, true, false, true])
  })

  it('count again from the last tap when the first came too early', () => {
    const taps = doubleTaps()
    expect([0, 700, 880].map((at) => tap(taps, at))).toEqual([false, false, true])
  })

  it('forget the first when something else comes in between', () => {
    const taps = doubleTaps()
    tap(taps, 0)
    taps.drop()
    expect(tap(taps, 200)).toBe(false)
  })
})
