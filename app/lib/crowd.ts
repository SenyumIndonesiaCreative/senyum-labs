import { clamp } from '~/garis/stage'

/** How much wider the one in front becomes, in pixels. */
export const GROW = 52

let front: HTMLElement | null = null
let grid: HTMLElement | null = null

/**
 * The crowd makes room: whoever is pointed at steps forward, and the people
 * around them lean aside. The further away, the less they move. Without
 * anyone, everybody goes back to their place.
 */
export function makeRoom(card: HTMLElement | null) {
  if (front === card) return
  front = card
  grid = card?.parentElement ?? grid
  if (!grid) return
  const style = getComputedStyle(grid)
  const gap = parseFloat(style.columnGap) || 0
  const width = card?.offsetWidth ?? 1
  const most = GROW / 2 - gap + 5
  // Every other column hangs a little lower, and the grid leaves that much room under the last row.
  const drop = parseFloat(style.paddingBottom) || 0
  const place = (el: HTMLElement) =>
    [el.offsetLeft, el.offsetTop + Number(getComputedStyle(el).getPropertyValue('--odd')) * drop] as const
  const [x, y] = card ? place(card) : [0, 0]
  if (card) grid.style.setProperty('--big', (1 + GROW / width).toFixed(3))

  const everyone = [...(grid.children as HTMLCollectionOf<HTMLElement>)]
  const moves = everyone.map((el) => {
    if (!card || el === card || Math.abs(el.offsetTop - card.offsetTop) > width * 5) return ''
    const [left, top] = place(el)
    const dx = (left - x) / (width + gap)
    const dy = (top - y) / (el.offsetHeight + gap)
    const far = Math.max(Math.abs(dx), Math.abs(dy))
    const push = (most * clamp(1 - (far - 1) / 4.2)) / far
    return push > 0 ? `${(dx * push).toFixed(1)}px ${(dy * push).toFixed(1)}px` : ''
  })
  // Reading first and writing after keeps the browser from measuring the page for every person.
  everyone.forEach((el, i) => (el.style.translate = moves[i]!))
}

/** Someone who leaves the page can't stay in front. */
export const leaveCrowd = (card: HTMLElement) => {
  if (front === card) makeRoom(null)
}
