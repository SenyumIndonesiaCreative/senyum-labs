import { useEffect, useRef, useState, type ImgHTMLAttributes, type ReactNode } from 'react'
import { picture, type MediaRef } from '~/lib/media'

/**
 * Tries each address the provider offers, then shows the fallback.
 *
 * The lines fetch the same picture themselves (see `bitmap` in garis/engine),
 * and a browser only uses one download for both when both ask in the same way.
 * So the first try asks like they do, and the next one asks plainly, in case
 * the host doesn't allow that.
 */
export function MediaImage({
  media,
  alt,
  fallback,
  ...rest
}: { media: MediaRef; alt: string; fallback: ReactNode } & Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'>) {
  const [attempt, setAttempt] = useState(0)
  const img = useRef<HTMLImageElement>(null)
  // A picture can fail before the page is ready to listen for it.
  useEffect(() => {
    if (img.current?.complete && !img.current.naturalWidth) setAttempt((n) => n + 1)
  }, [])
  const [best, ...others] = picture(media)
  const src = [best, best, ...others][attempt]
  if (!src) return fallback
  return (
    <img
      {...rest}
      ref={img}
      key={attempt}
      crossOrigin={attempt ? undefined : 'anonymous'}
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setAttempt((n) => n + 1)}
    />
  )
}
