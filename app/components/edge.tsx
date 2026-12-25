import { useEffect, useRef } from 'react'
import { calm, clamp, everyFrame, scrollPace } from '~/garis/stage'
import { lean } from '~/lib/crowd'

/** The line where one colour meets the next. It is never straight, and it bends more the faster the page moves. */
const edges = new Set<(bend: number) => void>()
let bend = 0
let push = 0

function flow(dt: number) {
  if (calm.matches) return
  const pace = scrollPace()
  push += (-(bend - Math.min(1, Math.abs(pace) * 0.55)) * 110 - push * 11) * dt
  bend += push * dt
  edges.forEach((put) => put(bend))
  // The columns of people drift apart a little, too.
  lean(pace * 17)
}
let stop: (() => void) | undefined

export function Edge() {
  const path = useRef<SVGPathElement>(null)
  useEffect(() => {
    const line = path.current!
    const svg = line.ownerSVGElement!
    let drawn = ''
    let w = 0
    const put = (bend: number) => {
      const c = (clamp(w * 0.022, 13, 30) * (1 + bend * 0.75)).toFixed(1)
      if (!w || drawn === w + c) return
      drawn = w + c
      line.setAttribute('d', `M0 91V89Q${w / 2} ${89 - 2 * Number(c)} ${w} 89V91Z`)
    }
    const settle = () => {
      w = svg.clientWidth
      put(bend)
    }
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
