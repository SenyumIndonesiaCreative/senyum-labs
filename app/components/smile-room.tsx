import { useRef, type ReactNode } from 'react'
import { calm, clamp, type Scene } from '~/garis/stage'
import { useScene } from '~/garis/use-scene'
import { arrive } from '~/lib/arrive'
import { Rise } from './rise'

/** The lines make a smile, also when there is little else to see. */
const smileScene = (): Scene => ({
  // It fills the page, so it may not take turns like the small drawings do: that would visibly stutter.
  step: () => !calm.matches,
  paint(view) {
    const { w, h } = view
    const tall = w <= 820
    const g = tall ? w * 0.9 : Math.min(w * 0.44, h * 0.8)
    view.draw({
      pitch: tall ? 5 : clamp(w / 225, 5, 8.4),
      relief: 9,
      pointer: view.pointer(),
      a: { smile: true, rect: [tall ? w / 2 : w * 0.74, tall ? h * 0.3 : h / 2, g, g] },
    })
  },
})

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
