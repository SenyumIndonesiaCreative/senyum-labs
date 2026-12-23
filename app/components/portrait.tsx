import { MediaImage } from '~/components/media-image'
import type { Person } from '~/data/types'
import { Contours, fingerprint } from './contours'
import { Figure } from './figure'

/** A person's picture. Until they add a photo, their figure stands in, on their own crop of the contour pattern. */
export function Portrait({ person }: { person: Person }) {
  const standIn = (
    <div className="face" aria-hidden="true">
      <Contours style={fingerprint(person.username)} />
      <Figure name={person.name} />
    </div>
  )
  if (!person.photo) return standIn
  return (
    <MediaImage
      media={person.photo}
      alt=""
      width={800}
      className="aspect-[4/5] w-full bg-face object-cover"
      fallback={standIn}
    />
  )
}
