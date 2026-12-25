import { useEffect, useRef, useState, useSyncExternalStore, type ImgHTMLAttributes, type ReactNode } from 'react'
import { isDark, linesFor, picture, whenLooked, type MediaRef } from '~/lib/media'

/** Tries each address the provider offers, then shows the fallback. A black picture gives way to our own lines. */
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
  const src = dark ? linesFor(media) : picture(media)[attempt]
  if (!src) return fallback
  return (
    <img
      {...rest}
      ref={img}
      key={src}
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setAttempt((n) => n + 1)}
    />
  )
}
