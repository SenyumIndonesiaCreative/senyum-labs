import { useRef, type ReactNode } from 'react'
import type { Rect } from '~/garis/engine'
import { calm, clamp, pageY, pointerAt, type Scene, type View } from '~/garis/stage'
import { useScene } from '~/garis/use-scene'
import { arrive } from '~/lib/arrive'
import { Rise } from './rise'

/** How long a blink takes, in seconds. */
const BLINK = 0.3
/** How far the eyes look aside at most, as a part of the smile's size. */
const ASIDE = 0.02

/** How high the header is, and how much of its own square the smile fills from top to bottom. */
const MENU = 64
const SHAPE = 0.68

/** The lines make a smile, also when there is little else to see. It looks at the pointer and blinks now and then. */
const smileScene = (): Scene => {
  let x = 0
  let y = 0
  let blink = 2.4
  const place = ({ canvas, w, h }: Pick<View, 'canvas' | 'w' | 'h'>) => {
    const tall = w <= 820 && h > w
    if (!tall) {
      const g = Math.min(w * 0.44, h * 0.8)
      return { tall, rect: [w * 0.74, h / 2, g, g] as Rect }
    }
    // Between the menu and the words, which take more room in one language than in the other.
    const words = canvas.nextElementSibling as HTMLElement
    const room = words.offsetTop - MENU
    const g = Math.min(w * 0.9, h * 0.5, (room - 16) / SHAPE)
    return { tall, rect: [w / 2, Math.min(h * 0.3, MENU + room / 2), g, g] as Rect }
  }
  return {
    // It fills the page, so it may not take turns like the small drawings do: that would visibly stutter.
    step(dt, view) {
      if (calm.matches) return false
      const at = pointerAt()
      const [cx, cy, g] = place(view).rect
      const dx = at ? at.x - cx : 0
      const dy = at ? at.y + pageY() - cy : 0
      const far = Math.max(g / 2, Math.hypot(dx, dy))
      const ease = 1 - Math.exp(-dt * 5)
      x += ((dx / far) * ASIDE - x) * ease
      y += ((dy / far) * ASIDE - y) * ease
      blink -= dt
      if (blink < -BLINK) blink = 3 + Math.random() * 4
      return true
    },
    paint(view) {
      const { w } = view
      const { tall, rect } = place(view)
      const lid = blink < 0 ? Math.max(0.08, Math.abs((-blink / BLINK) * 2 - 1)) : 1
      view.draw({
        pitch: tall ? 5 : clamp(w / 225, 5, 8.4),
        relief: 9,
        pointer: view.pointer(),
        gaze: [x, y, lid],
        a: { smile: true, rect },
      })
    },
  }
}

/** A page with one thing to say. */
export function SmileRoom({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useScene(canvas, smileScene)
  return (
    <section className="nobody">
      <canvas ref={canvas} aria-hidden="true" />
      <div>
        <Rise as="h1">{title}</Rise>
        <p className="up" ref={arrive}>
          {body}
        </p>
        {children}
      </div>
    </section>
  )
}
