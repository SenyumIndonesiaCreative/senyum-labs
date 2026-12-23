import type { CSSProperties } from 'react'
import type { Person } from '~/data/types'
import { clamp } from '~/garis/stage'

/** A person's plain portrait, shown where the lines can't be drawn. Four portraits per row, three rows. */
export const faceStill = ({ face }: Person): CSSProperties => ({
  backgroundPosition: `${((face % 4) / 3) * 100}% ${(Math.floor(face / 4) / 2) * 100}%`,
})

type Rect = [number, number, number, number]

/** A portrait standing on the bottom edge of a frame. */
export const standing = (w: number, h: number, x = 0, y = 0): Rect => {
  const side = Math.max(w, h)
  return [x + w / 2, y + h - side / 2, side, side]
}
export const cardPitch = (w: number) => clamp(w / 138, 3.6, 5.2)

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
