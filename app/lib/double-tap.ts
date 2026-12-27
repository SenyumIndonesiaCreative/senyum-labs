/** A tap lets go within this time and stays this close to where it began. Anything else is a hold or a push. */
const SHORT = 300
const STILL = 10
/** The second tap follows this soon, and lands this close to the first. */
const SOON = 350
const NEAR = 44

interface Point {
  x: number
  y: number
  at: number
}
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/** Tells two quick taps on one spot from everything else that a hand does. */
export function doubleTaps() {
  let down: Point | undefined
  let first: Point | undefined
  return {
    down(p: Point) {
      down = p
    },
    /** True when this lets go of the second tap. After that, it starts over. */
    up(p: Point): boolean {
      const tap = !!down && p.at - down.at <= SHORT && far(down, p) <= STILL
      const second = tap && !!first && down!.at - first.at <= SOON && far(first, p) <= NEAR
      first = tap && !second ? p : undefined
      down = undefined
      return second
    },
    /** Something else came in between. */
    drop() {
      down = first = undefined
    },
  }
}

/**
 * Listens for two quick taps, or a double click. Browsers have an event of their own for this,
 * but not all of them send it for fingers. What can be pressed or opened keeps its own taps.
 */
export function onDoubleTap(el: HTMLElement, then: (x: number, y: number) => void): () => void {
  const taps = doubleTaps()
  const quit = new AbortController()
  const on = { signal: quit.signal }
  const point = (e: PointerEvent): Point => ({ x: e.clientX, y: e.clientY, at: e.timeStamp })
  el.addEventListener(
    'pointerdown',
    (e) => {
      // A second finger, another mouse button, or a button on the picture.
      if (!e.isPrimary || e.button || (e.target as Element).closest('a, button')) taps.drop()
      else taps.down(point(e))
    },
    on,
  )
  el.addEventListener(
    'pointerup',
    (e) => {
      if (e.isPrimary && taps.up(point(e))) then(e.clientX, e.clientY)
    },
    on,
  )
  el.addEventListener('pointercancel', taps.drop, on)
  return () => quit.abort()
}
