import { describe, expect, it } from 'vitest'
import { scrollSteps } from '~/lib/scroll-steps'

/** Sends pushes, `every` so many milliseconds, and counts the steps. */
const count = (deltas: number[], every = 16, feel = scrollSteps(), from = 0) =>
  deltas.reduce((n, d, i) => n + feel(d, from + i * every, 700).step, 0)

/** Two fingers that push, and the momentum that follows. */
const flick = (top: number) => [4, 12, top * 0.6, top, ...Array.from({ length: 60 }, (_, i) => top * 0.93 ** (i + 1))]

describe('scrolling through the pictures of a post', () => {
  it('goes one picture on for one notch of a mouse wheel', () => {
    expect(count([100])).toBe(1)
    expect(count([-120])).toBe(-1)
  })

  it('goes on while the wheel keeps turning, but never skips several at once', () => {
    expect(count([100, 100, 100], 30)).toBe(1)
    expect(count([100, 100, 100], 500)).toBe(3)
    expect(count(Array(12).fill(100), 100)).toBe(3)
  })

  it('goes one picture on for one flick on a touchpad, however hard', () => {
    for (const top of [20, 45, 70, 160]) expect(count(flick(top))).toBe(1)
  })

  it('takes a second flick during the momentum of the first', () => {
    const feel = scrollSteps()
    expect(count(flick(60).slice(0, 40), 16, feel)).toBe(1)
    expect(count(flick(60), 16, feel, 640)).toBe(1)
  })

  it('is not fooled by gaps in the momentum', () => {
    const feel = scrollSteps()
    let now = 0
    const steps = flick(60).map((d, i) => feel(d, (now += i % 9 === 8 ? 220 : 16), 700).step)
    expect(steps.filter(Boolean)).toEqual([1])
  })

  it('follows a small push without a step', () => {
    const feel = scrollSteps()
    expect([10, 15, 20].map((d, i) => feel(d, i * 16, 700))).toEqual([
      { step: 0, by: 10 },
      { step: 0, by: 25 },
      { step: 0, by: 45 },
    ])
    // After a pause, it starts anew.
    expect(feel(10, 1000, 700).by).toBe(10)
  })
})
