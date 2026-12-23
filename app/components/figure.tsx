import { SMILE } from '~/brand/paths'

/**
 * A member of the family: a person's first letter wearing the logo's eyes,
 * standing on the bottom edge of its box. When it smiles, the letter gives way
 * to the logo's mouth. Always decorative: the name is written next to it.
 */
export function Figure({ name, smiling, className = '' }: { name: string; smiling?: boolean; className?: string }) {
  return (
    <span className={`figure ${className}`} data-smiling={smiling || undefined} aria-hidden="true">
      <span className="figure-letter">{name.charAt(0)}</span>
      <svg viewBox="854 57 219 216" fill="currentColor">
        <path className="figure-mouth" d={SMILE.mouth} />
        <g className="figure-eyes">
          {SMILE.eyes.map((eye) => (
            <rect
              key={eye.x}
              x={eye.x}
              y={eye.y}
              width={SMILE.eyeSize}
              height={SMILE.eyeSize}
              rx={SMILE.eyeRadius}
            />
          ))}
        </g>
      </svg>
    </span>
  )
}
