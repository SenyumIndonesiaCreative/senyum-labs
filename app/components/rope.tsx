import { useEffect, useRef, type Ref, useImperativeHandle } from 'react'
import { calm, clamp } from '~/garis/stage'
import { arrive } from '~/lib/arrive'
import { ring } from '~/lib/sound'

const REST = 45 // the middle of the string's box

export interface Pluck {
  /** Plucks the string. x: 0 to 1, from left to right. */
  pluck(x: number): void
}

/** A string across the page. It bends under the pointer and rings when let go. */
export function Rope({ note, handle }: { note: number; handle?: Ref<Pluck> }) {
  const svg = useRef<SVGSVGElement>(null)
  const pluck = useRef((_x: number) => {})
  useImperativeHandle(handle, () => ({ pluck: (x) => pluck.current(x) }), [])

  useEffect(() => {
    const el = svg.current!
    const path = el.querySelector('path')!
    const quit = new AbortController()
    const on = { signal: quit.signal }
    const timers: ReturnType<typeof setTimeout>[] = []
    let x = 0.5
    let y = 0
    let speed = 0
    let held = false
    let side = 0
    let frame = 0
    let last = 0
    let owed = 0

    const put = () => {
      const w = el.clientWidth || 1
      const at = x * w
      path.setAttribute(
        'd',
        `M-4 ${REST}C${at * 0.6} ${REST} ${at - w * 0.035} ${REST + y} ${at} ${REST + y}S${at + (w - at) * 0.4} ${REST} ${w + 4} ${REST}`,
      )
    }
    const move = (now: number) => {
      // The spring moves in steps of 1/120 second, so it feels the same on every screen.
      owed = Math.min(owed + now - last, 100)
      last = now
      for (; owed >= 1000 / 120; owed -= 1000 / 120) {
        if (held) continue
        speed = (speed - y * 0.17) * 0.977
        y += speed * 0.5
      }
      if (!held && Math.abs(y) + Math.abs(speed) < 0.15) {
        y = speed = 0
        el.classList.remove('hot')
      }
      put()
      frame = !held && (y || speed) ? requestAnimationFrame(move) : 0
    }
    const go = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(move)
    }
    const hold = (atX: number, atY: number) => {
      x = clamp(atX, 0.04, 0.96)
      y = atY
      speed = 0
      held = true
      el.classList.add('hot')
    }
    const free = () => {
      if (!held) return
      held = false
      ring(note, clamp(Math.abs(y) / 40))
      if (calm.matches) y = 0
      go()
    }
    pluck.current = (atX) => {
      hold(atX, 22)
      free()
    }

    put()
    // It is drawn across first, and then pulled tight.
    const tighten = () => {
      timers.push(
        setTimeout(() => {
          if (calm.matches || held) return
          x = 0.5
          y = 13
          speed = 0
          go()
        }, 950),
        setTimeout(() => el.classList.add('tied'), 1700),
      )
    }
    el.addEventListener('arrive', tighten, on)
    const place = (e: PointerEvent) => {
      const box = el.getBoundingClientRect()
      return [(e.clientX - box.left) / box.width, e.clientY - box.top - REST] as const
    }
    el.addEventListener(
      'pointermove',
      (e) => {
        const [atX, atY] = place(e)
        const now = Math.sign(atY)
        const crossed = side !== 0 && now !== side
        side = now || side
        if (!held && !crossed) return
        hold(atX, atY)
        if (Math.abs(atY) > 34) {
          free()
          side = 0
        }
        go()
      },
      on,
    )
    el.addEventListener(
      'pointerleave',
      () => {
        free()
        side = 0
      },
      on,
    )
    el.addEventListener(
      'pointerdown',
      (e) => {
        hold(place(e)[0], 26)
        free()
      },
      on,
    )
    addEventListener('resize', put, on)
    const off = arrive(el)
    return () => {
      off?.()
      quit.abort()
      timers.forEach(clearTimeout)
      cancelAnimationFrame(frame)
    }
  }, [note])

  return (
    <svg className="string" aria-hidden="true" ref={svg}>
      <path pathLength="1" d={`M-4 ${REST}H4000`} />
    </svg>
  )
}
