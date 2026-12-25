import { describe, expect, it } from 'vitest'
import { walk } from '~/garis/smile'

describe('walk', () => {
  it('spreads points evenly along straight lines', () => {
    expect(walk('M0 0L30 0L30 10', 4)).toEqual([
      [0, 0],
      [10, 0],
      [20, 0],
      [30, 0],
      [30, 10],
    ])
  })
  it('starts and ends where a curve does, with even steps in between', () => {
    const points = walk(
      'M854.1 154L854.1 176C854.1 243.1 901.5 273.1 963.6 273.1C1026.8 273.1 1073 243.9 1073 176L1073 154',
      72,
    )
    expect(points).toHaveLength(73)
    expect(points[0]).toEqual([854.1, 154])
    expect(points[72]![0]).toBeCloseTo(1073)
    expect(points[72]![1]).toBeCloseTo(154)
    const steps = points.slice(1).map((p, i) => Math.hypot(p[0]! - points[i]![0]!, p[1]! - points[i]![1]!))
    expect(Math.max(...steps) - Math.min(...steps)).toBeLessThan(0.05)
  })
})
