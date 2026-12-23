import { SMILE } from '~/brand/paths'
import { MediaImage } from '~/components/media-image'
import type { Person } from '~/data/types'
import { Contours, fingerprint } from './contours'

/**
 * A person's picture. Until they add a photo, their first letter wears the
 * logo's eyes, on their own crop of the contour pattern. It is decorative:
 * the name is always written next to it.
 */
export function Portrait({ person, smiling }: { person: Person; smiling?: boolean }) {
  const letterFace = (
    <div className="face" data-smiling={smiling || undefined} aria-hidden="true">
      <Contours style={fingerprint(person.username)} />
      <div className="face-letter">
        <span>{person.name.charAt(0)}</span>
      </div>
      <svg viewBox="854 57 219 216" fill="currentColor">
        <path className="face-mouth" d={SMILE.mouth} />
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
      </svg>
    </div>
  )
  if (!person.photo) return letterFace
  return (
    <MediaImage
      media={person.photo}
      alt=""
      width={800}
      className="aspect-[4/5] w-full bg-tile object-cover"
      fallback={letterFace}
    />
  )
}
