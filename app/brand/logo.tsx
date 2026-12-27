import type { CSSProperties } from 'react'
import { arrive } from '~/lib/arrive'
import { LETTERS, SMILE } from './paths'
import { SIC } from './sic'

const face = (
  <>
    <path className="mouth" d={SMILE.mouth} />
    {SMILE.eyes.map((eye) => (
      <rect
        className="eye"
        key={eye.x}
        x={eye.x}
        y={eye.y}
        width={SMILE.eyeSize}
        height={SMILE.eyeSize}
        rx={SMILE.eyeRadius}
      />
    ))}
  </>
)

/** The Senyum Labs logotype. Its "u" lifts a little when the link around it is pointed at. */
export function Logo() {
  return (
    <svg className="logo" viewBox="56 56 1640 438" fill="currentColor" aria-hidden="true" focusable="false">
      <path d={LETTERS.S + LETTERS.n + LETTERS.y + LETTERS.m + LETTERS.labs} />
      <path fillRule="evenodd" d={LETTERS.e} />
      <path className="u" d={LETTERS.u} />
    </svg>
  )
}

const order = ['S', 'e', 'n', 'y', 'u', 'm', 'labs'] as const

/** The large logotype at the end of the page. Its letters climb up one after another. */
export function LogoInLetters() {
  return (
    <svg
      className="logo"
      viewBox="56 56 1640 438"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      ref={arrive}
    >
      {order.map((letter, i) => (
        <g className="l" key={letter} style={{ '--n': i } as CSSProperties}>
          <path className={letter} fillRule="evenodd" d={LETTERS[letter]} />
        </g>
      ))}
    </svg>
  )
}

/** The smiling "u" alone, as the outline that fills when someone Smiles at a post. */
export function SmileMark() {
  return (
    <svg viewBox="844 47 239 236" aria-hidden="true" focusable="false">
      {face}
    </svg>
  )
}

/** The logo of Senyum Indonesia Creative, as the team uses it everywhere. The lights in its lens blink when it is pointed at. */
export function ParentLogo() {
  return (
    <svg
      className="parent"
      viewBox="0 0 2323 794"
      fill="currentColor"
      role="img"
      aria-label="Senyum Indonesia Creative"
    >
      <path fillRule="evenodd" d={SIC.camera} />
      {SIC.glints.map((glint) => (
        <path className="eye" key={glint} d={glint} />
      ))}
      <path fillRule="evenodd" d={SIC.words} />
    </svg>
  )
}
