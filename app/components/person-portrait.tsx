import { useRef, type RefObject } from 'react'
import type { Person } from '~/data/types'
import { calm, clamp, pointerMoving, span, type Scene } from '~/garis/stage'
import { useScene } from '~/garis/use-scene'
import { faceStill } from './portrait'

/** The person, drawn into the lines that run behind their whole page. */
export function PersonPortrait({ person, side }: { person: Person; side: RefObject<HTMLElement | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useScene(
    canvas,
    (): Scene => {
      let loose = calm.matches ? 0 : 0.9
      return {
        step(dt) {
          const before = loose
          loose = Math.max(0, loose - dt / 1.9)
          return before !== loose || pointerMoving()
        },
        paint(view) {
          const { w, h } = view
          const col = side.current
          const work = col?.querySelector<HTMLElement>('.work-kinds')
          if (!col || !work) return
          const tall = w <= 820
          const kinds = work.getBoundingClientRect()
          // On a phone the portrait stands behind the tabs; a single label lets it stand on the wall itself.
          const floor = kinds.top + scrollY + (work.classList.contains('single') ? kinds.height + 16 : 16)
          const box = tall
            ? Math.min(w * 0.58, floor - 62)
            : clamp(h - kinds.bottom - 6, 190, Math.min(col.clientWidth * 1.3, h * 0.66))
          view.draw({
            pitch: tall ? 3.7 : clamp(w / 270, 4.4, 6.6),
            edge: 1,
            pointer: view.pointer(),
            stir: tall ? 70 : 120,
            loose: span(loose, 0, 1),
            a: {
              face: person.face,
              rect: tall
                ? [w - box * 0.4, floor - scrollY - box / 2 + 6, box, box]
                : [col.offsetLeft + col.clientWidth / 2, h - box / 2 + 2, box, box],
            },
          })
        },
      }
    },
    3e6,
  )
  return (
    <div className="air">
      <div className="sheet" style={faceStill(person)} />
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  )
}
