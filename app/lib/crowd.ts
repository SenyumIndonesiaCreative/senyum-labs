import { clamp, hush, windowHigh } from '~/garis/stage'

/** How much wider the one in front becomes, in pixels. */
export const GROW = 52

/**
 * Only the people on the screen, and those just outside it, are kept ready. The
 * page does the same amount of work for forty people as for four thousand.
 */
const members = new Map<Element, (near: boolean) => void>()
/** Who is near, and which number they have in the grid. */
const nearby = new Map<HTMLElement, number>()
let onScreen: HTMLElement[] = []
let grid: HTMLElement | null = null

/** What it takes to know where someone stands without asking for every frame's place. */
function layout(box: HTMLElement) {
  const style = getComputedStyle(box)
  const gap = parseFloat(style.columnGap) || 0
  // Every other column hangs a little lower, and the grid leaves that much room under the last row.
  const step = parseFloat(style.paddingBottom) || 0
  return { gap, step, columns: Number(style.getPropertyValue('--n')) || 1 }
}

/** The grid's place on the page and the height of its rows. Read when something changed size, never while the page scrolls. */
interface Ground {
  top: number
  /** From one row to the next. */
  row: number
  /** One frame. */
  high: number
  columns: number
  /** How much lower every other column hangs. */
  step: number
}
let ground: Ground | null = null
function survey() {
  const first = grid?.firstElementChild as HTMLElement | null | undefined
  if (!grid?.isConnected || !first) return (ground = null)
  const { gap, columns, step } = layout(grid)
  const high = first.offsetHeight
  const top = grid.getBoundingClientRect().top + scrollY
  return (ground = { top, row: high + gap, high, columns, step })
}

/** The middle of someone's frame, from the top of the page. */
export function middleOf(card: HTMLElement): number {
  const at = nearby.get(card)
  if (at === undefined || !ground) return -Infinity
  return ground.top + Math.floor(at / ground.columns) * ground.row + ground.high / 2
}

let seen = ''
/** Finds out who is near the screen now, and tells those for whom that changed. */
function look(y: number) {
  if (!ground) return
  const { top, row, columns } = ground
  const box = grid!
  // Half a screen ahead they get ready. They only rest again further away, so nobody flickers at the border.
  const within = (screens: number) => {
    const from = Math.floor((y - windowHigh() * screens - top) / row) * columns
    const to = Math.ceil((y + windowHigh() * (1 + screens) - top) / row) * columns
    return [Math.max(0, from), Math.min(box.children.length, to)] as const
  }
  const [from, to] = within(0.5)
  const [least, most] = within(1.25)
  const [a, b] = within(0.05)
  // Most of the time, a scroll doesn't change any of this.
  const now = [from, to, least, most, a, b].join()
  if (now === seen) return
  seen = now
  const kept = new Set<Element>()
  for (let i = least; i < most; i++) {
    const card = box.children[i] as HTMLElement
    const known = nearby.has(card)
    if (known || (i >= from && i < to && members.has(card))) nearby.set(card, i)
    if (!known && nearby.has(card)) members.get(card)!(true)
    kept.add(card)
  }
  for (const card of nearby.keys()) if (!kept.has(card)) rest(card)
  onScreen = []
  for (let i = a; i < b; i++) onScreen.push(box.children[i] as HTMLElement)
}

/** Measures the crowd again and looks who is near. For when people have come, gone or moved. */
export function lookAround() {
  survey()
  seen = ''
  look(scrollY)
}

/** The place is read at once, while that is free. Everything that follows from it comes after the drawings of this frame. */
let due = 0
function onScroll() {
  const y = scrollY
  cancelAnimationFrame(due)
  due = requestAnimationFrame(() => look(y))
}

function rest(card: HTMLElement) {
  if (!nearby.delete(card)) return
  members.get(card)?.(false)
}

export const isNearby = (card: HTMLElement) => nearby.has(card)

let sizes: ResizeObserver | undefined
/** Joins the crowd. `onNear` hears when someone comes near the screen, and when they are far away again. */
export function joinCrowd(card: HTMLElement, onNear: (near: boolean) => void): () => void {
  if (!members.size) {
    grid = card.parentElement
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', lookAround)
    // Whatever moves the grid changes its size or that of the page.
    sizes = new ResizeObserver(lookAround)
    sizes.observe(grid!)
    sizes.observe(document.body)
  }
  members.set(card, onNear)
  return () => {
    nearby.delete(card)
    members.delete(card)
    if (members.size) return
    removeEventListener('scroll', onScroll)
    removeEventListener('resize', lookAround)
    cancelAnimationFrame(due)
    sizes!.disconnect()
    ground = null
  }
}

let leaning: HTMLElement[] = []
let lag = 0
/**
 * Lets every other column drift away from the rest, in pixels. The whole transform
 * is written on each card, because a browser takes a shortcut for that. A custom
 * property would make it look up every rule of every card again, in every frame.
 */
export function lean(drift: number) {
  const now = Math.round(drift * 2) / 2
  if ((now === lag && leaning === onScreen) || !ground) return
  for (const card of leaning) if (!now || !onScreen.includes(card)) card.style.transform = ''
  if (now) {
    const { columns, step } = ground
    for (const card of onScreen) {
      const lower = ((nearby.get(card) ?? 0) % columns) % 2
      if (lower) card.style.transform = `translateY(${step + now}px)`
    }
  }
  leaning = now ? onScreen : []
  lag = now
}

let front: HTMLElement | null = null
const aside = new Set<HTMLElement>()

/**
 * The crowd makes room: whoever is pointed at steps forward, and the people
 * around them lean aside. The further away, the less they move, and people off
 * the screen stay where they are. Without anyone, everybody goes back to their
 * place.
 */
export function makeRoom(card: HTMLElement | null) {
  if (front === card) return
  front = card
  hush(0.6)
  const moves = new Map<HTMLElement, string>()
  aside.forEach((el) => moves.set(el, ''))
  const box = card?.parentElement
  if (card && box) {
    const { gap, step, columns } = layout(box)
    const width = card.offsetWidth
    const most = GROW / 2 - gap + 5
    const place = (el: HTMLElement) =>
      [el.offsetLeft, el.offsetTop + Number(getComputedStyle(el).getPropertyValue('--odd')) * step] as const
    const [x, y] = place(card)
    card.style.setProperty('--big', (1 + GROW / width).toFixed(3))
    const all = box.children as HTMLCollectionOf<HTMLElement>
    const at = Array.prototype.indexOf.call(all, card) as number
    const reach = columns * 6
    const visible = new Set(onScreen)
    for (let i = Math.max(0, at - reach); i <= Math.min(all.length - 1, at + reach); i++) {
      const el = all[i]!
      if (el === card || (Math.abs(i - at) > columns + 1 && !visible.has(el))) continue
      const [left, top] = place(el)
      const dx = (left - x) / (width + gap)
      const dy = (top - y) / (el.offsetHeight + gap)
      const far = Math.max(Math.abs(dx), Math.abs(dy))
      const push = (most * clamp(1 - (far - 1) / 4.2)) / far
      if (push > 0) moves.set(el, `${(dx * push).toFixed(1)}px ${(dy * push).toFixed(1)}px`)
    }
    moves.set(card, '')
  }
  // Reading first and writing after keeps the browser from measuring the page for every person.
  aside.clear()
  moves.forEach((move, el) => {
    el.style.translate = move
    if (move) aside.add(el)
  })
}

/** Someone who leaves the page can't stay in front. */
export const leaveCrowd = (card: HTMLElement) => {
  if (front === card) makeRoom(null)
}
