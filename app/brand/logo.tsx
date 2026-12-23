import { BRACKETS, LETTERS, LOGO_HEIGHT, LOGO_WIDTH, SMILE } from './paths'

const eyes = SMILE.eyes.map((eye, i) => (
  <rect
    key={eye.x}
    className={`logo-eye logo-eye-${i}`}
    x={eye.x}
    y={eye.y}
    width={SMILE.eyeSize}
    height={SMILE.eyeSize}
    rx={SMILE.eyeRadius}
  />
))

/**
 * The Senyum Labs logotype. At rest it is the original drawing. When it smiles,
 * the tops of the "u" become two eyes and the rest becomes the mouth, with the
 * same spacing as the parent brand's wordmark. Motion lives in app.css.
 */
export function Logo({
  smiling = false,
  brackets = true,
  className = '',
}: {
  smiling?: boolean
  brackets?: boolean
  className?: string
}) {
  return (
    <svg
      className={`logo ${className}`}
      data-smiling={smiling || undefined}
      viewBox={brackets ? `0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}` : '56 56 1640 438'}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d={LETTERS.S + LETTERS.n + LETTERS.y} />
      <path fillRule="evenodd" d={LETTERS.e} />
      <path className="logo-u" d={LETTERS.u} />
      <g transform="translate(81 58)">
        <path className="logo-mouth" d={SMILE.mouth} />
        {eyes}
      </g>
      <path className="logo-m" d={LETTERS.m} />
      <path d={LETTERS.labs} />
      {brackets && <path d={BRACKETS} fill="none" stroke="currentColor" strokeWidth="2.4" />}
    </svg>
  )
}

/** The smiling "u" alone: header mark and favicon. */
export function SmileMark({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`smile-mark ${className}`}
      viewBox="854 57 219 216"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d={SMILE.mouth} />
      {eyes}
    </svg>
  )
}

/** The parent brand's wordmark, used only as the small "part of" signature. */
export function SenyumWordmark({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="58 56 1420 316" fill="currentColor" role="img" aria-label="Senyum Indonesia Creative">
      <path d={LETTERS.S + LETTERS.n + LETTERS.y} />
      <path fillRule="evenodd" d={LETTERS.e} />
      <g transform="translate(81 58)">
        <path d={SMILE.mouth} />
        {eyes}
      </g>
      <path transform="translate(43 0)" d={LETTERS.m} />
    </svg>
  )
}
