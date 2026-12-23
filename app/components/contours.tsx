import type { CSSProperties } from 'react'

/** A stable crop of the contour pattern for each name, like a fingerprint. */
export function fingerprint(seed: string): CSSProperties {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0
  h = (h ^ (h >>> 13)) >>> 0
  return {
    '--contour-x': `${h % 101}%`,
    '--contour-y': `${(h >>> 8) % 101}%`,
    '--contour-size': `${240 + ((h >>> 16) % 5) * 25}% auto`,
    '--contour-flip': (h >>> 24) % 2 ? -1 : 1,
  } as CSSProperties
}

export function Contours({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return <div className={`contours ${className}`} style={style} aria-hidden="true" />
}
