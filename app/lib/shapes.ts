/**
 * Hangs posts in rows so that every picture keeps its own shape: what stands
 * stays standing, and what lies stays lying. The order never changes. A row is
 * as wide as the wall, so all edges line up.
 */

/** How much wider or narrower than its picture a frame may be. More would cut off too much. */
export const CROP = 1.2
/** A picture this close to square may end up on either side of it. */
const SQUARISH = 1.1
/** Panoramas and very tall pictures are cut to these, or they would leave no room for their neighbours. */
const NARROWEST = 0.5
const WIDEST = 2.2

export interface Room {
  width: number
  /** What should fit on one screen. */
  height: number
  /** The most a wall may be before it becomes narrower to fit. A phone scrolls anyway, so there it may be higher. */
  most: number
  gap: number
  /** Posts get about this many pixels a side, or more. When there are too many for that, the wall grows. */
  least: number
}
export interface Row<T> {
  items: T[]
  /** How high it is, in pixels. */
  height: number
}
export interface Hung<T> {
  rows: Row<T>[]
  width: number
  height: number
}

const SMALL = 2

/** The width of a frame for its height, as it hangs next to others. Nothing known means square. */
export const frameShape = (shape = 1) => Math.min(WIDEST, Math.max(NARROWEST, shape))

/** Which posts share a row, when each should get about `area`. Looks at every way to split them that makes sense. */
function split(shapes: readonly number[], { width, gap }: Room, area: number): number[] {
  const n = shapes.length
  const cost = [0]
  const from = [0]
  for (let end = 1; end <= n; end++) {
    cost[end] = Infinity
    let sum = 0
    for (let start = end - 1; start >= 0; start--) {
      sum += shapes[start]!
      const inner = width - gap * (end - start - 1)
      if (inner <= 0) break
      const high = inner / sum
      let total = cost[start]!
      for (let i = start; i < end; i++) {
        const off = Math.log((high * high * shapes[i]!) / area)
        // Too small is worse than too large: a narrow frame between two wide ones is hard to see.
        total += off < 0 ? SMALL * off * off : off * off
      }
      if (total < cost[end]!) {
        cost[end] = total
        from[end] = start
      }
      // One more would only make them smaller still.
      if (high * high * WIDEST < area / 8) break
    }
  }
  const starts: number[] = []
  for (let end = n; end > 0; end = from[end]!) starts.unshift(from[end]!)
  return starts
}

export function hangUp<T>(items: readonly T[], shapeOf: (item: T) => number | undefined, room: Room): Hung<T> {
  const shapes = items.map((it) => frameShape(shapeOf(it)))
  const { width, height, most, gap, least } = room
  if (!items.length) return { rows: [], width, height: 0 }

  // Cropping may never turn a standing picture into a lying one, or the other way around.
  let slimmer = 1 / CROP
  let wider = CROP
  for (const s of shapes) {
    if (s >= SQUARISH) slimmer = Math.max(slimmer, 1 / s)
    if (s <= 1 / SQUARISH) wider = Math.min(wider, 1 / s)
  }

  const lay = (starts: readonly number[], wide: number) =>
    starts.map((start, i) => {
      const end = starts[i + 1] ?? items.length
      const sum = shapes.slice(start, end).reduce((a, b) => a + b, 0)
      return { items: items.slice(start, end), height: (wide - gap * (end - start - 1)) / sum }
    })
  const high = (rows: readonly Row<T>[]) => rows.reduce((sum, r) => sum + r.height, 0)

  const fair = (width * height) / items.length
  if (fair < least * least) {
    const rows = lay(split(shapes, room, least * least), width)
    return { rows, width, height: high(rows) + gap * (rows.length - 1) }
  }

  // They fit on one screen. Of all the ways to do that, the one that leaves the least of it empty.
  let best: Hung<T> | undefined
  let worst = Infinity
  const tried = new Set<string>()
  for (let much = 0.3; much < 2.6; much *= 1.12) {
    const starts = split(shapes, room, fair * much)
    const key = starts.join()
    if (tried.has(key)) continue
    tried.add(key)
    const gaps = gap * (starts.length - 1)
    let wide = width
    let rows = lay(starts, wide)
    let crop = high(rows) / Math.max(1, height - gaps)
    if (crop > wider) {
      // Too high, even when cropped. A phone lets it be, and elsewhere the wall becomes narrower.
      const spare = Math.max(1, most - gaps) * wider
      if (high(rows) > spare) {
        // Every row loses the same width, so its height falls in a straight line.
        const narrow = lay(starts, wide - 1)
        wide = Math.max(1, wide - (high(rows) - spare) / (high(rows) - high(narrow)))
        rows = lay(starts, wide)
      }
      crop = Math.min(wider, Math.max(1, high(rows) / Math.max(1, most - gaps)))
    }
    // Too low: cropping helps when it fills the screen, or nearly. Otherwise every picture may as well be whole.
    if (crop < slimmer) crop = crop > slimmer * 0.93 ? slimmer : 1
    rows = rows.map((r) => ({ ...r, height: r.height / crop }))
    const tall = high(rows) + gaps
    const sizes = rows.map((r) => Math.log(((wide - gap * (r.items.length - 1)) * r.height) / r.items.length))
    const mean = sizes.reduce((a, b) => a + b, 0) / sizes.length
    const uneven = Math.sqrt(sizes.reduce((sum, s) => sum + (s - mean) ** 2, 0) / sizes.length)
    const empty = 1 - (wide * Math.min(tall, height)) / (width * height)
    const over = Math.max(0, tall / height - 1)
    const bad = empty + over + 0.25 * uneven + 0.4 * Math.abs(Math.log(crop))
    if (bad < worst) {
      worst = bad
      best = { rows, width: wide, height: tall }
    }
  }
  return best!
}
