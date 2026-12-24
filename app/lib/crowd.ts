import { clamp, hush } from '~/garis/stage'

/** How much wider the one in front becomes, in pixels. */
export const GROW = 52

/**
 * Only the people on the screen, and those just outside it, are kept ready. The
 * page does the same amount of work for forty people as for four thousand.
 */
const members = new Map<Element, (near: boolean) => void>()
const nearby = new Set<HTMLElement>()
let onScreen: HTMLElement[] = []
let grid: HTMLElement | null = null

/** What it takes to know where someone stands without asking for every frame's place. */
function layout(box: HTMLElement) {
  const style = getComputedStyle(box)
  const gap = parseFloat(style.columnGap) || 0
  return { style, gap, columns: Number(style.getPropertyValue('--n')) || 1 }
}

/** Finds out who is near the screen now, and tells those for whom that changed. */
export function lookAround() {
  const box = grid
  const first = box?.firstElementChild as HTMLElement | null | undefined
  if (!box?.isConnected || !first) return
  const { gap, columns } = layout(box)
  const row = first.offsetHeight + gap
  const top = box.getBoundingClientRect().top
  // Half a screen ahead they get ready. They only rest again further away, so nobody flickers at the border.
  const within = (screens: number) => {
    const from = Math.floor((-innerHeight * screens - top) / row) * columns
    const to = Math.ceil((innerHeight * (1 + screens) - top) / row) * columns
    return [Math.max(0, from), Math.min(box.children.length, to)] as const
  }
  const [from, to] = within(0.5)
  const [least, most] = within(1.25)
  const kept = new Set<Element>()
  for (let i = least; i < most; i++) {
    const card = box.children[i] as HTMLElement
    if (i >= from && i < to && !nearby.has(card) && members.has(card)) {
      nearby.add(card)
      members.get(card)!(true)
    }
    kept.add(card)
  }
  for (const card of nearby) if (!kept.has(card)) rest(card)
  const [a, b] = within(0.05)
  onScreen = []
  for (let i = a; i < b; i++) onScreen.push(box.children[i] as HTMLElement)
}

function rest(card: HTMLElement) {
  if (!nearby.delete(card)) return
  members.get(card)?.(false)
}

export const isNearby = (card: HTMLElement) => nearby.has(card)

/** Joins the crowd. `onNear` hears when someone comes near the screen, and when they are far away again. */
export function joinCrowd(card: HTMLElement, onNear: (near: boolean) => void): () => void {
  if (!members.size) {
    addEventListener('scroll', lookAround, { passive: true })
    addEventListener('resize', lookAround)
  }
  grid = card.parentElement
  members.set(card, onNear)
  return () => {
    nearby.delete(card)
    members.delete(card)
    if (members.size) return
    removeEventListener('scroll', lookAround)
    removeEventListener('resize', lookAround)
  }
}

let leaning: HTMLElement[] = []
let lag = 0
/** Lets the columns drift apart, in pixels. Set on each card, or the browser would look at everything inside the grid again. */
export function lean(drift: number) {
  const now = Math.round(drift * 2) / 2
  if (now === lag && leaning === onScreen) return
  const gone = leaning === onScreen ? [] : leaning.filter((card) => !onScreen.includes(card))
  gone.forEach((card) => card.style.removeProperty('--lag'))
  if (now || lag) onScreen.forEach((card) => card.style.setProperty('--lag', `${now}px`))
  leaning = onScreen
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
    const { style, gap, columns } = layout(box)
    const width = card.offsetWidth
    const most = GROW / 2 - gap + 5
    // Every other column hangs a little lower, and the grid leaves that much room under the last row.
    const drop = parseFloat(style.paddingBottom) || 0
    const place = (el: HTMLElement) =>
      [el.offsetLeft, el.offsetTop + Number(getComputedStyle(el).getPropertyValue('--odd')) * drop] as const
    const [x, y] = place(card)
    box.style.setProperty('--big', (1 + GROW / width).toFixed(3))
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
