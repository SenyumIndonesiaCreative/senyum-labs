import { useEffect, useRef, type RefObject } from 'react'
import { calm } from '~/garis/stage'

/** The line under a field: slack at rest, livelier when used. Returns a function that plucks it. */
export function useWave(root: RefObject<HTMLElement | null>, line: RefObject<SVGPathElement | null>) {
  const pluck = useRef(() => {})
  useEffect(() => {
    const box = root.current!
    const path = line.current!
    let height = 1.6
    let kick = 0
    let phase = 0
    let frame = 0
    let last = 0
    let over = false
    const put = () => {
      const w = path.ownerSVGElement!.clientWidth || 1
      let d = ''
      for (let x = 0; x <= w; x += 6) {
        const y = 14 + Math.sin(x / 26 + phase) * Math.sin((Math.PI * x) / w) * (height + kick)
        d += `${x ? 'L' : 'M'}${x} ${y.toFixed(2)}`
      }
      path.setAttribute('d', d)
    }
    const goal = () => (box.contains(document.activeElement) ? 5 : over ? 3.4 : 1.6)
    const move = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      height += (goal() - height) * (1 - Math.exp(-dt * 5))
      kick *= Math.exp(-dt * 3.2)
      phase -= dt * (1.4 + height * 0.7 + kick * 0.5)
      put()
      frame = goal() > 1.6 || height > 1.65 || kick > 0.05 ? requestAnimationFrame(move) : 0
    }
    const go = () => {
      if (frame || calm.matches) return
      last = performance.now()
      frame = requestAnimationFrame(move)
    }
    const enter = () => {
      over = true
      go()
    }
    const leave = () => {
      over = false
    }
    pluck.current = () => {
      kick = Math.min(9, kick + 4)
      go()
    }
    put()
    box.addEventListener('pointerenter', enter)
    box.addEventListener('pointerleave', leave)
    box.addEventListener('focusin', go)
    // Its length also changes when the words beside it do.
    const length = new ResizeObserver(put)
    length.observe(box)
    return () => {
      cancelAnimationFrame(frame)
      box.removeEventListener('pointerenter', enter)
      box.removeEventListener('pointerleave', leave)
      box.removeEventListener('focusin', go)
      length.disconnect()
    }
  }, [root, line])
  return pluck
}
