import { flushSync } from 'react-dom'
import { calm, clamp, lerp } from '~/garis/stage'

/** The page's own easing, for movement started from code. Same as --ease in garis.css. */
export const EASE = 'cubic-bezier(.19,1,.22,1)'

/** Makes a change and lets the old and new layouts melt together. `after` runs once the page has changed. */
export async function soft(make: () => void, after?: () => void): Promise<void> {
  const apply = () => {
    flushSync(make)
    after?.()
  }
  if (calm.matches || !document.startViewTransition) return apply()
  const { dataset } = document.documentElement
  // Without this mark, garis.css treats the change as a move to another page.
  dataset.go = 'melt'
  const melting = document.startViewTransition(apply)
  // Another change may come in between and take over. That is fine.
  melting.ready.catch(() => {})
  await melting.finished.catch(() => {})
  delete dataset.go
}

/** Changes the words on the page without setting anything else in motion. */
export function quietly(change: () => void): Promise<void> {
  const { classList } = document.documentElement
  return soft(() => {
    classList.add('still')
    setTimeout(() => classList.remove('still'), 120)
    change()
  })
}
export const isQuiet = () => document.documentElement.classList.contains('still')

let trip = 0
/** A long scroll in one soft push. The visitor can always take over. */
export function travel(to: number) {
  cancelAnimationFrame(trip)
  const from = scrollY
  const y = clamp(to, 0, document.documentElement.scrollHeight - innerHeight)
  const far = Math.abs(y - from)
  if (calm.matches || far < 2) return scrollTo(0, y)
  const long = clamp(520 + far * 0.22, 700, 1800)
  let begun = 0
  const move = (now: number) => {
    begun ||= now
    const x = clamp((now - begun) / long)
    scrollTo(0, lerp(from, y, x < 0.5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2))
    if (x < 1) trip = requestAnimationFrame(move)
  }
  trip = requestAnimationFrame(move)
}
/** Where an element is on the whole page. */
export const topOf = (el: Element) => el.getBoundingClientRect().top + scrollY

/**
 * Movement every button shares: colour floods it from where the pointer comes in
 * and drains to where it leaves, and it leans a little toward the pointer.
 */
export function wakeButtons(): () => void {
  const flood = (e: PointerEvent) => {
    const pill = (e.target as Element).closest?.<HTMLElement>('.pill')
    if (!pill || pill.contains(e.relatedTarget as Node | null)) return
    const r = pill.getBoundingClientRect()
    pill.style.setProperty('--mx', `${e.clientX - r.left}px`)
    pill.style.setProperty('--my', `${e.clientY - r.top}px`)
  }
  let pulled: HTMLElement | null = null
  const drop = () => {
    if (pulled) pulled.style.translate = ''
    pulled = null
  }
  const lean = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || calm.matches) return
    const button = (e.target as Element).closest?.<HTMLElement>('.pill, .orb') ?? null
    if (pulled !== button) drop()
    pulled = button
    if (!button) return
    const r = button.getBoundingClientRect()
    const x = clamp((e.clientX - r.left - r.width / 2) * 0.14, -9, 9)
    const y = clamp((e.clientY - r.top - r.height / 2) * 0.2, -6, 6)
    button.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`
  }
  const stopTrip = () => cancelAnimationFrame(trip)
  const quit = new AbortController()
  const on = { passive: true, signal: quit.signal }
  addEventListener('pointerover', flood, on)
  addEventListener('pointerout', flood, on)
  addEventListener('pointermove', lean, on)
  document.addEventListener('mouseleave', drop, on)
  for (const kind of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(kind, stopTrip, on)
  return () => quit.abort()
}
