import { useEffect, useRef, type RefObject } from 'react'
import type { PageOwner } from '~/data/types'
import { faceState } from '~/garis/engine'
import { calm, clamp, lerp, span, type Scene } from '~/garis/stage'
import { useScene } from '~/garis/use-scene'
import { isAwake } from '~/lib/arrive'
import { portraitOf } from '~/lib/media'
import { PlainPortrait, type Lift } from './portrait'

interface Props {
  person: PageOwner
  side: RefObject<HTMLElement | null>
  /** Coming from the crowd, the portrait walks from its frame to its place here. */
  from?: Lift
  /** A post is open in front of it. */
  behind: boolean
}

/** On a phone, a name too long to stand beside the portrait gets a smaller one below it, so its letters never lie on dark hair. */
function beside(name: Element | null, w: number, box: number, floor: number) {
  if (!name) return box
  const end = Math.max(...Array.from(name.querySelectorAll('.w'), (word) => word.getBoundingClientRect().right))
  return end < w - box * 0.8 ? box : Math.min(box, Math.max(110, floor - name.getBoundingClientRect().bottom))
}

/** The person, in front of the lines that run behind their whole page. The lines bring them in, and then make way for the clear photo. */
export function PersonPortrait({ person, side, from, behind }: Props) {
  const hidden = useRef(behind)
  hidden.current = behind
  const air = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  /** The portrait has passed behind the work, which can appear now. */
  const through = () => air.current?.classList.remove('passing')
  useScene(
    canvas,
    (): Scene => {
      let loose = calm.matches ? 0 : from ? 0.45 : 0.95
      let way = from && !calm.matches ? 1 : 0
      let clear = calm.matches ? 1 : 0
      let seen = false
      const face = portraitOf(person)
      return {
        step(dt, view) {
          if (faceState(face) !== 'ready' || !isAwake()) return true
          if (!seen) view.refresh()
          seen = true
          loose = Math.max(0, loose - dt / 1.9)
          way = Math.max(0, way - dt / 1.35)
          if (way < 0.32) through()
          if (loose + way < 0.12) clear = Math.min(1, clear + dt / 1.1)
          // As large as this, it would visibly stutter if it took turns while it rests. Behind an open post nobody
          // sees that, and the picture or video in front gets the device to itself.
          return (!calm.matches && !hidden.current) || loose + way > 0 || clear < 1
        },
        paint(view) {
          const { w, h } = view
          const col = side.current
          const work = col?.querySelector<HTMLElement>('.work-kinds')
          if (!col || !work || !canvas.current) return
          const tall = w <= 820
          const kinds = work.getBoundingClientRect()
          // At the end of the page the canvas moves up together with the words, so the portrait keeps its size.
          const { top } = canvas.current.getBoundingClientRect()
          // On a phone the portrait stands behind the tabs; a single label lets it stand on the wall itself.
          const floor = kinds.top + scrollY + (work.classList.contains('single') ? kinds.height + 16 : 16)
          const box = tall
            ? beside(col.querySelector('h1'), w, Math.min(w * 0.58, floor - 62), floor - scrollY)
            : clamp((h - (kinds.bottom - top)) * 0.95 - 6, 190, Math.min(col.clientWidth * 1.3, h * 0.66))
          const pitch = tall ? 3.7 : clamp(w / 270, 4.4, 6.6)
          const place = tall
            ? [w - box * 0.4, floor - scrollY - box / 2 + 6, box, box]
            : [col.offsetLeft + col.clientWidth / 2, h - box / 2 + 2, box, box]
          const k = from ? span(way, 0, 1) : 0
          view.draw({
            pitch: lerp(pitch, from?.pitch ?? pitch, k),
            edge: 1,
            pointer: view.pointer(),
            stir: tall ? 70 : 120,
            loose: span(loose, 0, 1),
            clear: span(clear, 0, 1),
            a: {
              face,
              rect: place.map((v, i) => lerp(v, from?.rect[i] ?? v, k)) as [number, number, number, number],
            },
          })
        },
      }
    },
    3e6,
  )
  useEffect(() => {
    // Whatever happens to the portrait, nobody waits longer than this for the work.
    const late = setTimeout(through, 2500)
    return () => clearTimeout(late)
  }, [])

  return (
    <div className={from ? 'air passing' : 'air'} ref={air}>
      <div className="sheet">
        <PlainPortrait person={person} />
      </div>
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  )
}
