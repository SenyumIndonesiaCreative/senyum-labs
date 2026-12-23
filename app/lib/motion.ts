import { flushSync } from 'react-dom'
import { calm } from '~/garis/stage'

/** The page's own easing, for movement started from code. Same as --ease in garis.css. */
export const EASE = 'cubic-bezier(.19,1,.22,1)'

/** Makes a change and lets the old and new layouts melt together. `after` runs once the page has changed. */
export async function soft(change: () => void, after?: () => void): Promise<void> {
  const apply = () => {
    flushSync(change)
    after?.()
  }
  if (calm.matches || !document.startViewTransition) return apply()
  await document.startViewTransition(apply).finished.catch(() => {})
}

/** Colour floods a button from where the pointer comes in, and drains to where it leaves. */
export function floodPills(): () => void {
  const flood = (e: PointerEvent) => {
    const pill = (e.target as Element).closest?.<HTMLElement>('.pill')
    if (!pill || pill.contains(e.relatedTarget as Node | null)) return
    const r = pill.getBoundingClientRect()
    pill.style.setProperty('--mx', `${e.clientX - r.left}px`)
    pill.style.setProperty('--my', `${e.clientY - r.top}px`)
  }
  addEventListener('pointerover', flood)
  addEventListener('pointerout', flood)
  return () => {
    removeEventListener('pointerover', flood)
    removeEventListener('pointerout', flood)
  }
}
