import { useEffect, useRef, useState } from 'react'
import { clamp } from '~/garis/stage'
import { useLanguage } from '~/i18n'

/** How long a pointer rests on a checkmark before it is explained, and how long it may be away before the words go. */
const REST = 120
const AWAY = 160
/** Between the checkmark and the words, and between the words and the edge of the screen. */
const GAP = 9
const EDGE = 12
/** A checkmark is small, so a finger may land this far beside it. */
const NEAR = 8

const tickAt = (target: EventTarget | null) => (target as Element | null)?.closest?.('.tick') ?? undefined

/** The checkmark under a finger, or right beside it. */
function tickNear(e: MouseEvent) {
  const ticks = (e.target as Element).closest('.card, .frame, .chips, .checks li, .given')?.querySelectorAll('.tick')
  return (
    tickAt(e.target) ??
    [...(ticks ?? [])].find((tick) => {
      const r = tick.getBoundingClientRect()
      return (
        e.clientX > r.left - NEAR && e.clientX < r.right + NEAR && e.clientY > r.top - NEAR && e.clientY < r.bottom + NEAR
      )
    })
  )
}

/**
 * Says what a checkmark means: when a pointer rests on it, when a finger taps
 * it, and when the keyboard reaches a choice that has one. There is one of
 * these for the whole site, so hundreds of frames cost nothing.
 */
export function Meaning() {
  const m = useLanguage().t.people.checkmark
  const bubble = useRef<HTMLDivElement>(null)
  const [what, setWhat] = useState('')

  useEffect(() => {
    const el = bubble.current!
    let tick: Element | undefined
    let reader: Element | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    let frame = 0
    let touched = false

    const hide = () => {
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      el.classList.remove('on')
      tick?.classList.remove('told')
      reader?.removeAttribute('aria-describedby')
      tick = reader = undefined
    }
    // A frame grows under the pointer and a page scrolls, so the words stay with their checkmark.
    const follow = () => {
      const r = tick!.getBoundingClientRect()
      const wide = document.documentElement.clientWidth
      if (!r.width || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > wide) return hide()
      const x = r.left + r.width / 2
      const left = clamp(x - el.offsetWidth / 2, EDGE, wide - EDGE - el.offsetWidth)
      const above = r.top - GAP - el.offsetHeight
      const under = above < EDGE
      el.classList.toggle('under', under)
      el.style.translate = `${left}px ${under ? r.bottom + GAP : above}px`
      el.style.setProperty('--from', `${x - left}px`)
      frame = requestAnimationFrame(follow)
    }
    const show = (next: Element) => {
      clearTimeout(timer)
      if (next === tick) return
      hide()
      tick = next
      setWhat(next.getAttribute('data-of') ?? '')
      next.classList.add('told')
      el.classList.add('on')
      frame = requestAnimationFrame(follow)
    }

    const over = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const next = tickAt(e.target)
      // A choice moves the page under a pointer that rests. Whoever uses the keyboard is still reading.
      if (reader && !next) return
      clearTimeout(timer)
      if (next) timer = setTimeout(show, tick ? 0 : REST, next)
      else if (tick && !el.contains(e.target as Node)) timer = setTimeout(hide, AWAY)
    }
    const down = (e: PointerEvent) => {
      touched = e.pointerType === 'touch'
    }
    const tap = (e: MouseEvent) => {
      // A tap on a label also clicks its input. That is the same tap.
      if (!touched || !e.detail || (e.target as Element).matches('input')) return
      const next = tickNear(e)
      if (!next || next === tick) return hide()
      // Otherwise the page would leave before anyone has read it.
      if (next.closest('a')) {
        e.preventDefault()
        e.stopPropagation()
      }
      show(next)
    }
    const focus = (e: FocusEvent) => {
      const at = e.target as Element
      const next = at.matches('label input:focus-visible') && at.closest('label')!.querySelector('.tick')
      if (!next) return
      show(next)
      reader = at
      at.setAttribute('aria-describedby', el.id)
    }
    const blur = () => reader && hide()
    const key = (e: KeyboardEvent) => e.key === 'Escape' && hide()

    const page = document.documentElement
    document.addEventListener('pointerover', over)
    page.addEventListener('pointerleave', hide)
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('click', tap, true)
    document.addEventListener('focusin', focus)
    document.addEventListener('focusout', blur)
    document.addEventListener('keydown', key)
    return () => {
      hide()
      document.removeEventListener('pointerover', over)
      page.removeEventListener('pointerleave', hide)
      document.removeEventListener('pointerdown', down, true)
      document.removeEventListener('click', tap, true)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('focusout', blur)
      document.removeEventListener('keydown', key)
    }
  }, [])

  return (
    <div className="meaning" role="tooltip" id="checkmark-meaning" ref={bubble}>
      <strong>{what && m.title(what)}</strong>
      <p>{m.body}</p>
    </div>
  )
}
