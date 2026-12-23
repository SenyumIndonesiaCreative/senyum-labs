import { useRef } from 'react'
import { clamp, type Scene } from '~/garis/stage'
import { useScene } from '~/garis/use-scene'
import { HereLink } from '~/components/here-link'
import { Rise } from '~/components/rise'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'

export const meta = () => [{ title: 'Senyum Labs' }]

/** The lines still make a smile, even when nobody is home. */
const smileScene = (): Scene => ({
  step: () => false,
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

export default function NotFound() {
  const { t } = useLanguage()
  const canvas = useRef<HTMLCanvasElement>(null)
  useScene(canvas, smileScene)
  return (
    <section className="nobody">
      <canvas ref={canvas} aria-hidden="true" />
      <div>
        <Rise as="h1">{t.notFound.title}</Rise>
        <p className="up" ref={arrive}>
          {t.notFound.body}
        </p>
        <HereLink className="pill up" ref={arrive} to="/">
          {t.notFound.cta}
        </HereLink>
      </div>
    </section>
  )
}
