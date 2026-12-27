import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { drawLines } from '~/garis/loader'
import { clamp, lerp } from '~/garis/maths'
import { calm, isStrained } from '~/garis/stage'
import { isAwake } from '~/lib/arrive'

/** How long the line runs across the screen, and when all lines are gone. In seconds. */
const RUNS = 0.3
const OVER = 0.85

const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)

/**
 * Between two pages, one line runs across the screen and opens into the new page, as at the end of the greeting. Going
 * back, it runs back. From a frame to its person the portrait makes the move, and a device that can hardly keep up
 * gets the plain fade.
 */
export function Thread({ page }: { page: string }) {
  const was = useRef(page)
  const back = useNavigationType() === 'POP'
  const { state } = useLocation() as { state: { fromCrowd?: true } | null }
  const carried = !back && !!state?.fromCrowd

  // Before the browser takes its picture of the new page, so that the line is part of the change.
  useLayoutEffect(() => {
    if (was.current === page) return
    was.current = page
    if (carried || calm.matches || !isAwake() || !document.startViewTransition || isStrained()) return
    // Made here, because React would take the greeting's own canvas for one that is in the page from the start.
    const canvas = document.createElement('canvas')
    canvas.className = 'thread'
    canvas.setAttribute('aria-hidden', 'true')
    const c = canvas.getContext('2d')!
    const { dataset } = document.documentElement
    const W = innerWidth
    const H = innerHeight
    const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1.2e6 / (W * H)))
    canvas.width = W * k
    canvas.height = H * k
    document.body.append(canvas)
    dataset.thread = ''
    let begun = 0
    let frame = 0
    const over = () => {
      cancelAnimationFrame(frame)
      canvas.remove()
      delete dataset.thread
    }
    const move = (now: number) => {
      begun ||= now
      const t = (now - begun) / 1000
      // It goes only when the browser's own change is over too, or that would begin again.
      if (t > OVER + 0.15) return over()
      frame = requestAnimationFrame(move)
      c.setTransform(k, 0, 0, k, 0, 0)
      c.clearRect(0, 0, W, H)
      if (t >= OVER) return
      if (t >= RUNS) return drawLines(c, W, H, lerp(0.42, 1, (t - RUNS) / (OVER - RUNS)))
      const far = inOut(clamp(t / RUNS)) * W
      c.strokeStyle = '#141412'
      c.lineWidth = 1.8
      c.beginPath()
      for (let i = 0; i <= 40; i++) {
        const x = (far * i) / 40
        // It swings while it runs, and lies still when it arrives.
        const y = H / 2 + Math.sin(x * 0.012 - t * 16) * 9 * (1 - t / RUNS) * Math.sin((Math.PI * i) / 40)
        c.lineTo(back ? W - x : x, y)
      }
      c.stroke()
    }
    frame = requestAnimationFrame(move)
    return over
  }, [page, carried, back])

  return null
}
