import type { CSSProperties } from 'react'
import type { Person } from '~/data/types'

/** A person's plain portrait, shown where the lines can't be drawn. Four portraits per row, three rows. */
export const faceStill = ({ face }: Person): CSSProperties => ({
  backgroundPosition: `${((face % 4) / 3) * 100}% ${(Math.floor(face / 4) / 2) * 100}%`,
})
