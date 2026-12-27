import { useEffect, useRef, useState, useSyncExternalStore, type ImgHTMLAttributes, type ReactNode } from 'react'
import { isDark, linesFor, picture, whenLooked, type MediaRef } from '~/lib/media'

/**
 * Tries each address the provider offers, then shows the fallback.
 * A black picture gives way to our own lines.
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
  const dark = useSyncExternalStore(
    whenLooked,
    () => !!isDark(media),
    () => false,
  )
  // A picture from the video itself can come later, when its author has just chosen one.
  const urls = useSyncExternalStore(
    whenLooked,
    () => picture(media),
    () => picture(media),
  )
  const [best, ...others] = urls
  const [tried, setTried] = useState(best)
  if (tried !== best) {
    setTried(best)
    setAttempt(0)
  }
  const src = dark ? linesFor(media) : [best, best, ...others][attempt]
  if (!src) return fallback
  return (
    <img
      {...rest}
      ref={img}
      key={dark ? 'lines' : attempt}
      crossOrigin={attempt || dark ? undefined : 'anonymous'}
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setAttempt((n) => n + 1)}
    />
  )
}
