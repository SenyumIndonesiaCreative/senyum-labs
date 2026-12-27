import { Fragment, useEffect, useRef, type CSSProperties } from 'react'
import { arrive } from '~/lib/arrive'
import { logoLife } from './logo-life'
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

const order = ['S', 'e', 'n', 'y', 'u', 'm', 'labs'] as const

/** One letter. The "u" also has the smile it can turn into (`logo-life.ts`), hidden until then. */
const letter = (it: (typeof order)[number]) => (
  <>
    <path className={it} fillRule="evenodd" d={LETTERS[it]} />
    {it === 'u' && (
      <g className="beam" display="none">
        <path />
        <rect />
        <rect />
      </g>
    )}
  </>
)

/** The Senyum Labs logotype. Its "u" smiles when the link around it is pointed at, and while the site is waiting. */
export function Logo() {
  const svg = useRef<SVGSVGElement>(null)
  useEffect(() => logoLife(svg.current!, svg.current!.closest('a') ?? svg.current!, true), [])
  return (
    <svg className="logo" viewBox="56 56 1640 438" fill="currentColor" aria-hidden="true" focusable="false" ref={svg}>
      {order.map((it) => (
        <Fragment key={it}>{letter(it)}</Fragment>
      ))}
    </svg>
  )
}

/** The large logotype at the end of the page. Its letters climb up one after another, and it smiles too. */
export function LogoInLetters() {
  const svg = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const away = arrive(svg.current)
    const rest = logoLife(svg.current!, svg.current!)
    return () => {
      away?.()
      rest()
    }
  }, [])
  return (
    <svg className="logo" viewBox="56 56 1640 438" fill="currentColor" aria-hidden="true" focusable="false" ref={svg}>
      {order.map((it, i) => (
        <g className="l" key={it} style={{ '--n': i } as CSSProperties}>
          {letter(it)}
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

/**
 * The signature of Senyum Indonesia Creative: its camera, and the "Senyum" with the smile. The capital stands
 * in the middle of the camera's body, at 72% of its height. The smile and the lens blink when it is pointed at.
 */
export function ParentLogo() {
  return (
    <svg
      className="parent"
      viewBox="0 0 3430 794"
      fill="currentColor"
      role="img"
      aria-label="Senyum Indonesia Creative"
    >
      <path fillRule="evenodd" d={SIC.camera} />
      {SIC.glints.map((glint) => (
        <path className="eye" key={glint} d={glint} />
      ))}
      <g transform="translate(880.3 69.3) scale(1.7284)">
        <path d={LETTERS.S + LETTERS.n + LETTERS.y} />
        <path fillRule="evenodd" d={LETTERS.e} />
        <g transform="translate(81 58)">{face}</g>
        <path transform="translate(43 0)" d={LETTERS.m} />
      </g>
    </svg>
  )
}
