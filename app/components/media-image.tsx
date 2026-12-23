import { useState, type ReactNode } from 'react'
import { providerFor, type MediaRef } from '~/lib/media'

/** Tries each image address the provider offers, then shows the fallback. */
export function MediaImage({
  media,
  alt,
  width,
  className,
  fallback,
}: {
  media: MediaRef
  alt: string
  width: number
  className?: string
  fallback: ReactNode
}) {
  const [attempt, setAttempt] = useState(0)
  const src = providerFor(media).imageUrls(media, width)[attempt]
  if (!src) return fallback
  return (
    <img
      key={src}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className={className}
      onError={() => setAttempt((n) => n + 1)}
    />
  )
}
