import { useRef, type ReactNode } from 'react'
import { shortName } from '~/data/disciplines'
import { onFrame } from '~/data/on-frame'
import type { Person } from '~/data/types'
import { faceState, type Shape } from '~/garis/engine'
import { calm, span, type Scene } from '~/garis/stage'
import { useLive } from '~/garis/use-live'
import { useScene } from '~/garis/use-scene'
import { useLanguage } from '~/i18n'
import { arrive, isAwake } from '~/lib/arrive'
import type { Portrait } from '~/lib/media'
import { Tick } from './icons'
import { cardPitch, standing } from './portrait'

/**
 * Someone's frame while their page is still being made. It looks like the ones
 * on the people page. Without a portrait the lines smile, and a new portrait
 * flows into the place of the one before.
 */
export function Frame({
  portrait,
  name,
  disciplines,
  checkmarks = [],
  published = [],
  batch,
  children,
}: {
  portrait?: Portrait
  name: string
  disciplines: string[]
  checkmarks?: string[]
  /** Their posts that visitors can see. */
  published?: readonly { disciplines: readonly string[] }[]
  batch?: Person['batch'] | null
  children?: ReactNode
}) {
  const { lang, t } = useLanguage()
  const live = useLive()
  const canvas = useRef<HTMLCanvasElement>(null)
  const words = useRef<HTMLDivElement>(null)
  const want = useRef(portrait)
  want.current = portrait

  useScene(
    canvas,
    (): Scene => {
      let from: Portrait | undefined
      let to: Portrait | undefined
      let flow = 0
      let tall = 0
      return {
        step(dt, view) {
          if (!isAwake()) return true
          const next = want.current
          const before = tall
          if (!flow && next !== to && (!next || faceState(next) === 'ready')) {
            from = to
            to = next
            flow = 0.0001
          }
          if (flow) {
            flow += calm.matches ? 1 : dt / 1.5
            if (flow >= 1) {
              from = to
              flow = 0
              view.refresh()
            }
          }
          // For one frame after the page changed, there may be no words any more.
          tall = words.current?.offsetHeight ?? tall
          // Small drawings may take turns while they rest. One this large would visibly stutter.
          return !calm.matches || flow > 0 || tall !== before
        },
        paint(view) {
          const { w, h } = view
          const shape = (p: Portrait | undefined): Shape =>
            p ? { face: p, rect: standing(w, h) } : { smile: true, rect: [w / 2, h * 0.44, w * 0.74, w * 0.74] }
          const k = span(flow, 0, 1)
          const shade = (from ? 1 - k : 0) + (to ? k : 0)
          view.draw({
            pitch: cardPitch(w),
            pointer: view.pointer(),
            stir: 60,
            foot: flow ? shade : to ? 1 : 0,
            footAt: Math.min(0.47, Math.max(0.04, 0.73 - tall / h)),
            a: shape(flow ? from : to),
            ...(flow ? { mix: k, b: shape(to) } : {}),
          })
        },
      }
    },
    1.6e6,
  )
  const does = onFrame(
    disciplines.map((id) => ({ id, verified: checkmarks.includes(id) })),
    published,
  )
  return (
    <div className="frame up" data-empty={portrait ? undefined : ''} ref={arrive}>
      <div className="sheet">
        {!live && portrait && <img src={portrait.photo} alt="" draggable={false} />}
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      {children}
      <div className="meta" ref={words}>
        {disciplines.length > 0 && (
          <ul className="does">
            {does.first.map((d) => (
              <li key={d.id}>
                {shortName(d.id, lang)}
                {d.verified && <Tick of={d.id} />}
              </li>
            ))}
            {does.more > 0 && (
              <li>
                <span aria-hidden="true">+{does.more}</span>
                <span className="vh">{t.people.more(does.more)}</span>
              </li>
            )}
          </ul>
        )}
        {name && <h3>{name}</h3>}
        {batch && (
          <p className="from" lang={typeof batch === 'number' ? undefined : 'id'}>
            {typeof batch === 'number' ? t.people.batch(batch) : t.people.kin[batch]}
          </p>
        )}
      </div>
    </div>
  )
}
