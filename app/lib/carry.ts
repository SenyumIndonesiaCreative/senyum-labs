/**
 * Moves pictures from one place to another. A frame is laid out once, where it
 * ends, and gets there with a shift, a cut and a scale. So the browser measures
 * nothing while it moves, and the picture inside is never squeezed.
 */

/** A frame as the visitor sees it: where it is on the screen, and how round its corners are. */
export interface Spot {
  left: number
  top: number
  width: number
  height: number
  round: string
}

/** Soft at both ends, but quick to answer. */
const GLIDE = 'cubic-bezier(.3,0,.1,1)'

/** Where a frame is right now, also halfway through a move. */
export function spotOf(el: Element): Spot {
  const { left, top, width, height } = el.getBoundingClientRect()
  const { clipPath, borderRadius } = getComputedStyle(el)
  const [, cut, round] = /^inset\((.+?)(?: round (.+))?\)$/.exec(clipPath) ?? []
  if (!cut) return { left, top, width, height, round: borderRadius }
  const [y = 0, x = y] = cut.split(' ').map(parseFloat)
  return { left: left + x, top: top + y, width: width - 2 * x, height: height - 2 * y, round: round ?? '0px' }
}

/** A picture inside a frame, with its own size. */
export interface Layer {
  el: HTMLElement
  width: number
  height: number
}
export const layerOf = (el: HTMLImageElement | HTMLCanvasElement): Layer =>
  el instanceof HTMLImageElement
    ? { el, width: el.naturalWidth, height: el.naturalHeight }
    : { el, width: el.width, height: el.height }
/** How much larger than itself a picture is shown to fill a frame. */
const filling = (it: Layer, to: Spot) => Math.max(to.width / it.width, to.height / it.height)

const moves = new WeakMap<HTMLElement, () => void>()
/** Puts a frame down where it is laid out, if it was moving. */
export const land = (frame: HTMLElement) => moves.get(frame)?.()

/** Moves a frame that is already laid out at `to`, so that it seems to come from `from`. Settles once it is there. */
export function carry(
  frame: HTMLElement,
  layers: readonly Layer[],
  from: Spot,
  to: Spot,
  duration: number,
): Promise<void> {
  land(frame)
  const timing = { duration, easing: GLIDE }
  const x = from.left + from.width / 2 - to.left - to.width / 2
  const y = from.top + from.height / 2 - to.top - to.height / 2
  const cut = `inset(${(to.height - from.height) / 2}px ${(to.width - from.width) / 2}px round ${from.round})`
  const move = frame.animate({ translate: [`${x}px ${y}px`, '0px 0px'] }, timing)
  const all = [move, frame.animate({ clipPath: [cut, `inset(0px 0px round ${to.round})`] }, timing)]
  frame.style.overflow = 'visible'
  // A picture that is still on its way in has no size yet. It takes the shape of its frame.
  const sized = layers.map((it) => (it.width && it.height ? it : { ...it, width: to.width, height: to.height }))
  for (const it of sized) {
    // The whole picture, with what the frame cuts off. On the way, other parts of it may be in sight than at the end.
    const fills = filling(it, to)
    const w = it.width * fills
    const h = it.height * fills
    Object.assign(it.el.style, {
      inset: 'auto',
      left: `${(to.width - w) / 2}px`,
      top: `${(to.height - h) / 2}px`,
      width: `${w}px`,
      height: `${h}px`,
    })
    all.push(it.el.animate({ scale: [filling(it, from) / fills, 1] }, timing))
  }
  return new Promise((done) => {
    const down = () => {
      if (moves.get(frame) !== down) return
      moves.delete(frame)
      all.forEach((a) => a.cancel())
      frame.style.overflow = ''
      for (const { el } of sized) el.style.inset = el.style.width = el.style.height = ''
      done()
    }
    moves.set(frame, down)
    move.finished.then(down, down)
  })
}
