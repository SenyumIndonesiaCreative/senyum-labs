import { useCallback, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { calm } from '~/garis/stage'
import { EASE } from './motion'

/** The same things, with one of them somewhere else. */
export function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list]
  const [it] = next.splice(from, 1)
  if (it !== undefined) next.splice(to, 0, it)
  return next
}

const EDGE = 90

/**
 * Lets people put things in their own order: pick one up by its handle, or with
 * a mouse anywhere on it, and the others make room. The arrow keys do the same
 * on a handle. Each thing carries `data-sort` with its id, and the handle
 * carries `data-handle`. The box around them has to be positioned.
 */
export function useOrder(
  ids: readonly string[],
  /** Called for every new place while something moves, with what it is that moves. */
  onMove: (ids: string[], id: string) => void,
  /** Called once, when it is put down somewhere else. */
  onDone?: (ids: string[]) => void,
) {
  const root = useRef<HTMLDivElement>(null)
  const [lifted, setLifted] = useState<string>()
  const now = useRef({ ids, onMove, onDone })
  now.current = { ids, onMove, onDone }
  const places = useRef(new Map<string, DOMRect>())
  const held = useRef<{ id: string; el: HTMLElement; put: () => void } | undefined>(undefined)

  const things = () => [...(root.current?.querySelectorAll<HTMLElement>('[data-sort]') ?? [])]
  /** Where everything is on the screen right now, also in the middle of a movement. */
  const remember = () => {
    places.current = new Map(things().map((el) => [el.dataset.sort!, el.getBoundingClientRect()]))
  }
  const change = (next: string[], id: string) => {
    remember()
    now.current.onMove(next, id)
  }

  // Whatever changed its place glides there from where it was.
  const row = ids.join()
  useLayoutEffect(() => {
    held.current?.put()
    if (calm.matches) return
    for (const el of things()) {
      const was = places.current.get(el.dataset.sort!)
      if (!was || el === held.current?.el) continue
      el.getAnimations().forEach((a) => a.id === 'order' && a.cancel())
      const is = el.getBoundingClientRect()
      const [x, y] = [was.x - is.x, was.y - is.y]
      const [w, h] = [was.width / is.width, was.height / is.height]
      if (Math.abs(x) + Math.abs(y) + Math.abs(was.width - is.width) < 1) continue
      el.animate([{ transform: `translate(${x}px, ${y}px) scale(${w}, ${h})` }, { transform: 'none' }], {
        id: 'order',
        duration: 700,
        easing: EASE,
      })
    }
    places.current.clear()
  }, [row])

  const pick = useCallback((e: PointerEvent) => {
    const from = e.target as Element
    const el = from.closest<HTMLElement>('[data-sort]')
    if (!el || e.button || !e.isPrimary || held.current) return
    const handle = from.closest('[data-handle]')
    if (!handle && (e.pointerType !== 'mouse' || from.closest('button:not([data-body]), input'))) return
    const id = el.dataset.sort!
    const start = [...now.current.ids]
    const point = { x: e.clientX, y: e.clientY }
    let grip: { x: number; y: number } | undefined
    let frame = 0
    const quit = new AbortController()
    const on = { signal: quit.signal }

    const put = () => {
      el.style.translate = ''
      const at = el.getBoundingClientRect()
      el.style.translate = `${point.x - grip!.x * at.width - at.left}px ${point.y - grip!.y * at.height - at.top}px`
    }
    const lift = () => {
      const at = el.getBoundingClientRect()
      // As a part of its size, because the first place can be a larger one.
      grip = { x: (point.x - at.left) / at.width, y: (point.y - at.top) / at.height }
      held.current = { id, el, put }
      setLifted(id)
      document.documentElement.classList.add('sorting')
      frame = requestAnimationFrame(nearEdge)
    }
    const look = () => {
      put()
      // The place whose middle is nearest to the pointer.
      let best = Infinity
      let to = -1
      const corner = root.current!.getBoundingClientRect()
      now.current.ids.forEach((other, i) => {
        const box = things().find((t) => t.dataset.sort === other)
        if (!box) return
        // Where it belongs, not where it is while it glides or is carried.
        const d = Math.hypot(
          corner.left + box.offsetLeft + box.offsetWidth / 2 - point.x,
          corner.top + box.offsetTop + box.offsetHeight / 2 - point.y,
        )
        if (d < best) {
          best = d
          to = i
        }
      })
      const at = now.current.ids.indexOf(id)
      if (to >= 0 && to !== at) change(moved(now.current.ids, at, to), id)
    }
    /** Near the top or the bottom of the screen, the page comes along. */
    const nearEdge = () => {
      const by = point.y < EDGE ? point.y - EDGE : Math.max(0, point.y - innerHeight + EDGE)
      if (by) {
        scrollBy(0, by * 0.16)
        look()
      }
      frame = requestAnimationFrame(nearEdge)
    }
    const move = (next: globalThis.PointerEvent) => {
      if (next.pointerId !== e.pointerId) return
      const far = Math.hypot(next.clientX - point.x, next.clientY - point.y)
      if (!grip && far < (handle ? 3 : 7)) return
      if (!grip) lift()
      point.x = next.clientX
      point.y = next.clientY
      look()
    }
    const end = () => {
      quit.abort()
      cancelAnimationFrame(frame)
      if (!grip) return
      held.current = undefined
      const from = el.style.translate
      el.style.translate = ''
      if (!calm.matches) el.animate([{ translate: from }, { translate: 'none' }], { duration: 600, easing: EASE })
      setLifted(undefined)
      document.documentElement.classList.remove('sorting')
      // Letting go is not a click on what was carried.
      const calmed = new AbortController()
      const swallow = (click: Event) => {
        click.preventDefault()
        click.stopPropagation()
      }
      addEventListener('click', swallow, { capture: true, signal: calmed.signal })
      setTimeout(() => calmed.abort(), 0)
      if (now.current.ids.join() !== start.join()) now.current.onDone?.([...now.current.ids])
    }
    addEventListener('pointermove', move, on)
    addEventListener('pointerup', end, on)
    addEventListener('pointercancel', end, on)
  }, [])

  const keys = useCallback((e: KeyboardEvent) => {
    if (!(e.target as Element).closest('[data-handle]')) return
    const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]
    const id = (e.target as Element).closest<HTMLElement>('[data-sort]')?.dataset.sort
    if (!by || !id) return
    e.preventDefault()
    const { ids, onDone } = now.current
    const at = ids.indexOf(id)
    const to = at + by
    if (to < 0 || to >= ids.length) return
    const next = moved(ids, at, to)
    change(next, id)
    onDone?.(next)
  }, [])

  return { root, lifted, hands: { onPointerDown: pick, onKeyDown: keys }, remember }
}
