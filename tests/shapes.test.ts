import { describe, expect, it } from 'vitest'
import { CROP, hangUp, type Room } from '~/lib/shapes'

/** 1440 x 900, a wide screen, a small laptop, and a phone. */
const desk: Room = { width: 903, height: 788, most: 788, gap: 14, least: 170 }
const phone: Room = { width: 362, height: 430, most: 675, gap: 9, least: 124 }
const rooms = [desk, { width: 1610, height: 968, most: 968, gap: 16, least: 170 }, { ...desk, width: 640, height: 500, most: 500 }, phone]

const reel = 9 / 16
const film = 16 / 9
const kinds = [reel, film, 4 / 5, 4 / 3, 1, 3 / 4, 3 / 2, reel, 2 / 3, film, 0.9]
const some = (n: number, step = 1) => Array.from({ length: n }, (_, i) => kinds[(i * step) % kinds.length]!)
const itself = (shape: number) => shape

/** Every frame that hangs, with the shape of its picture. */
const framesIn = (shapes: readonly number[], room: Room) => {
  const { rows, width } = hangUp(shapes, itself, room)
  return rows.flatMap(({ items, height }) => {
    const sum = items.reduce((a, b) => a + b, 0)
    const inner = width - room.gap * (items.length - 1)
    return items.map((shape) => ({ shape, width: (inner * shape) / sum, height }))
  })
}
const everyWall = (look: (shapes: number[], room: Room) => void) => {
  for (const room of rooms) for (const step of [1, 3, 7]) for (let n = 1; n <= 60; n++) look(some(n, step), room)
}

describe('the wall', () => {
  it('keeps standing pictures standing and lying pictures lying, and cuts off only a little', () => {
    everyWall((shapes, room) => {
      for (const { shape, width, height } of framesIn(shapes, room)) {
        const frame = width / height
        if (shape <= 0.9) expect(frame).toBeLessThan(1.001)
        if (shape >= 1.1) expect(frame).toBeGreaterThan(0.999)
        expect(Math.max(frame / shape, shape / frame)).toBeLessThan(CROP + 0.001)
      }
    })
  })

  it('hangs every post once, in the order of its author, with no empty row', () => {
    everyWall((shapes, room) => {
      const { rows } = hangUp(shapes, itself, room)
      expect(rows.flatMap((r) => r.items)).toEqual(shapes)
      expect(rows.every((r) => r.items.length > 0)).toBe(true)
    })
  })

  it('fits up to twenty posts on one desktop screen', () => {
    for (const step of [1, 3, 7]) {
      for (let n = 1; n <= 20; n++) {
        const { width, height } = hangUp(some(n, step), itself, desk)
        expect(height).toBeLessThan(desk.height + 0.5)
        expect(width).toBeLessThan(desk.width + 0.5)
      }
    }
  })

  it('grows instead of shrinking the pictures when there are many posts', () => {
    for (const room of [desk, phone]) {
      const { width, height } = hangUp(some(60), itself, room)
      expect(width).toBe(room.width)
      expect(height).toBeGreaterThan(room.height * 1.5)
      for (const frame of framesIn(some(60), room)) expect(Math.min(frame.width, frame.height)).toBeGreaterThan(60)
    }
  })

  it('hangs a picture of unknown shape square, and leaves room beside a very wide one', () => {
    const { rows } = hangUp([undefined], (shape) => shape, desk)
    expect(rows).toHaveLength(1)
    expect(Math.min(...framesIn([2.2, reel, 2.2], phone).map((f) => f.width))).toBeGreaterThan(40)
    expect(hangUp([12, reel], itself, desk).height).toBeGreaterThan(200)
    expect(hangUp([], itself, desk).rows).toEqual([])
  })
})
