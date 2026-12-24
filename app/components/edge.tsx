import { useEffect, useRef } from 'react'
import { calm, clamp, everyFrame } from '~/garis/stage'

/** The line where one colour meets the next. It is never straight, and it bends more the faster the page moves. */
const edges = new Set<(bend: number) => void>()
let was = 0
let pace = 0
let bend = 0
let push = 0
let lag = ''

function flow(dt: number) {
  const y = scrollY
  const now = clamp((y - was) / dt / 1000, -4, 4)
  was = y
  if (calm.matches) return
  pace += (now - pace) * (1 - Math.exp(-dt * 7))
  if (Math.abs(pace) < 0.002) pace = 0
  push += (-(bend - Math.min(1, Math.abs(pace) * 0.55)) * 110 - push * 11) * dt
  bend += push * dt
  // The two columns of people drift apart a little, too.
  const drift = `${(pace * 13).toFixed(1)}px`
  if (drift !== lag) {
    lag = drift
    // On each card rather than on the grid, or the browser would look at every element in every card again.
    document.querySelectorAll<HTMLElement>('.card').forEach((card) => card.style.setProperty('--lag', drift))
  }
  edges.forEach((put) => put(bend))
}
let stop: (() => void) | undefined

export function Edge() {
  const path = useRef<SVGPathElement>(null)
  useEffect(() => {
    const line = path.current!
    const svg = line.ownerSVGElement!
    let drawn = ''
    const put = (bend: number) => {
      const w = svg.clientWidth
      const c = (clamp(w * 0.022, 13, 30) * (1 + bend * 0.75)).toFixed(1)
      if (!w || drawn === w + c) return
      drawn = w + c
      line.setAttribute('d', `M0 91V89Q${w / 2} ${89 - 2 * Number(c)} ${w} 89V91Z`)
    }
    const settle = () => put(bend)
    settle()
    edges.add(put)
    addEventListener('resize', settle)
    stop ??= everyFrame(flow)
    return () => {
      edges.delete(put)
      removeEventListener('resize', settle)
      if (edges.size) return
      stop?.()
      stop = undefined
    }
  }, [])
  return (
    <svg className="edge" aria-hidden="true">
      <path ref={path} />
    </svg>
  )
}
