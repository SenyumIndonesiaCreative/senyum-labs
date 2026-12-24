import { useLayoutEffect, useRef } from 'react'
import { calm } from '~/garis/stage'
import { EASE, isQuiet } from '~/lib/motion'

/** A word or number that rolls over to its next value. Its space grows or shrinks to fit. */
export function Roll({ text, up = true }: { text: string; up?: boolean }) {
  const root = useRef<HTMLSpanElement>(null)
  const was = useRef(text)
  useLayoutEffect(() => {
    const el = root.current!
    const old = was.current
    was.current = text
    if (old === text || calm.matches || isQuiet() || !el.offsetWidth) return
    el.querySelectorAll('.past').forEach((x) => x.remove())
    const now = el.firstElementChild as HTMLElement
    const past = document.createElement('span')
    past.className = 'past'
    past.setAttribute('aria-hidden', 'true')
    past.textContent = old
    el.append(past)
    const way = up ? 1 : -1
    const timing = { duration: 700, easing: EASE }
    el.animate([{ width: `${past.offsetWidth}px` }, { width: `${now.offsetWidth}px` }], timing)
    now.animate([{ transform: `translateY(${105 * way}%)` }, { transform: 'none' }], timing)
    const leaving = past.animate([{ transform: 'none' }, { transform: `translateY(${-105 * way}%)` }], {
      ...timing,
      fill: 'forwards',
    })
    leaving.finished.then(
      () => past.remove(),
      () => {},
    )
  }, [text, up])
  return (
    <span className="roll" ref={root}>
      <span>{text || '\u00a0'}</span>
    </span>
  )
}

/** A number in which only the digits that change turn over. */
export function Count({ value }: { value: number }) {
  const was = useRef(value)
  const up = value >= was.current
  useLayoutEffect(() => {
    was.current = value
  }, [value])
  const digits = [...String(value)]
  return digits.map((digit, i) => <Roll key={digits.length - i} text={digit} up={up} />)
}
