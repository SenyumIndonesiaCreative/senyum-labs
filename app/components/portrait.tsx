import type { PageOwner } from '~/data/types'
import { clamp } from '~/garis/stage'
import { portraitOf } from '~/lib/media'

/** A person's plain portrait, shown where the lines can't be drawn. The name always stands beside it. */
export const PlainPortrait = ({ person }: { person: PageOwner }) => (
  <img src={portraitOf(person).photo} alt="" loading="lazy" decoding="async" draggable={false} />
)

type Rect = [number, number, number, number]

/** A portrait standing on the bottom edge of a frame. */
export const standing = (w: number, h: number, x = 0, y = 0): Rect => {
  const side = Math.max(w, h)
  return [x + w / 2, y + h - side / 2, side, side]
}
/** How far apart the lines are in a frame. */
export const cardPitch = (w: number) => clamp(w / 72, 2.7, 5.2)

/** Where a portrait stood in the crowd when it was chosen, so it can walk from there to its own page. */
export interface Lift {
  rect: Rect
  pitch: number
}
let lift: (Lift & { at: number }) | undefined

export function liftFrom(card: HTMLElement) {
  const r = card.querySelector('.sheet')!.getBoundingClientRect()
  lift = { rect: standing(r.width, r.height, r.left, r.top), pitch: cardPitch(r.width), at: performance.now() }
}

/** Only counts when the page opens right after the choice. */
export function takeLift(): Lift | undefined {
  const it = lift
  lift = undefined
  return it && performance.now() - it.at < 1500 ? it : undefined
}
