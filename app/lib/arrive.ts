/**
 * How things arrive. Everything that comes on screen for the first time does so
 * with a small movement: headings climb out of their own line (`rise`), the rest
 * rises gently (`up`), and strings are drawn across. garis.css hides them until
 * they carry the class `in`, but only while the page has the class `moves`.
 */
import { calm, scrollPace } from '~/garis/stage'
import { EASE } from './motion'

let awake = false
let wake = () => {}
/** Settles once the greeting is over and the page is on. */
export const awakening = new Promise<void>((done) => (wake = done))
export const isAwake = () => awake

/** Faster than this, in pixels per millisecond, the page flies past. */
const FLYING = 1.4

const waiting = new Set<Element>()
let eyes: IntersectionObserver | undefined

function watch(el: Element) {
  eyes ??= new IntersectionObserver(
    (changes) => {
      // Neighbours that appear together come one after another.
      const row = new Map<Element | null, number>()
      for (const { isIntersecting, target } of changes) {
        if (!isIntersecting) continue
        const n = row.get(target.parentElement) ?? 0
        row.set(target.parentElement, n + 1)
        enter(
          target as HTMLElement,
          n * (changes.length > 10 ? 36 : 80) + Number((target as HTMLElement).dataset?.late ?? 0),
        )
      }
    },
    { rootMargin: '0px 0px -4% 0px' },
  )
  eyes.observe(el)
}

function enter(el: HTMLElement, delay: number) {
  eyes?.unobserve(el)
  if (el.classList.contains('in')) return
  el.classList.add('in')
  // While the page flies past, dozens would rise at once and nobody would see it. They are simply there.
  if (el.classList.contains('up') && !calm.matches && Math.abs(scrollPace()) < FLYING) {
    el.animate(
      [
        { opacity: 0, translate: '0 30px' },
        { opacity: 1, translate: '0 0' },
      ],
      { duration: 1100, delay, easing: EASE, fill: 'backwards' },
    )
  }
  el.dispatchEvent(new Event('arrive'))
}

/** A ref for anything that should arrive when it is first seen. */
export function arrive(el: Element | null) {
  if (!el) return
  if (awake) watch(el)
  else waiting.add(el)
  return () => {
    waiting.delete(el)
    eyes?.unobserve(el)
  }
}

/** The greeting is over: whatever is on screen arrives now. */
export function wakeUp() {
  if (awake) return
  awake = true
  waiting.forEach(watch)
  waiting.clear()
  wake()
}
