import { useCallback, useLayoutEffect, useMemo, useState, type CSSProperties, type RefObject } from 'react'
import type { Post } from '~/data/types'
import { isAwake } from '~/lib/arrive'
import { shapeOf } from '~/lib/media'
import { hangUp, type Room } from '~/lib/shapes'
import { Tile } from './tile'

interface Size extends Room {
  slim: boolean
}
const gapAt = (wide: number) => Math.min(16, Math.max(9, wide / 100))
/** Before the screen is measured: a guess that is right for most screens. */
const GUESS: Room = { width: 900, height: 720, most: 720, gap: 14, least: 170 }
/** On a phone the page scrolls anyway, so one tall picture may be higher than what is left of the first screen. */
const sizeOf = (width: number, height: number, slim: boolean): Size => ({
  width,
  height,
  most: slim ? Math.max(height, innerHeight * 0.8) : height,
  gap: gapAt(innerWidth),
  least: slim ? 124 : 170,
  slim,
})
/** What the wall will measure, almost. A right guess saves hanging every picture twice when someone's page opens. */
function expected(): Size | undefined {
  // The page was built with the other guess, and the first visit has to begin with the same one.
  if (!isAwake()) return undefined
  return innerWidth <= 820
    ? sizeOf(innerWidth - 28, Math.max(390, innerHeight - 330), true)
    : sizeOf(innerWidth * 0.627, innerHeight - 112, false)
}

/** Hangs every post in its own shape, so that all of them fit on one screen, or as close to it as there are posts. */
export function Wall({
  posts,
  to,
  label,
  seen,
  late,
  ref: wall,
}: {
  posts: readonly Post[]
  to: (post: Post) => string
  label: string
  /** Posts whose picture has arrived before. */
  seen: Set<string>
  late: number
  ref: RefObject<HTMLDivElement | null>
}) {
  const [size, setSize] = useState(expected)

  const measure = useCallback(() => {
    const el = wall.current
    if (!el) return
    const slim = innerWidth <= 820
    const height = slim
      ? Math.max(390, innerHeight - (el.getBoundingClientRect().top + scrollY) - 16)
      : innerHeight - 112
    const next = sizeOf(el.clientWidth, height, slim)
    setSize((old) => (old && old.width === next.width && Math.abs(old.height - height) < 1 ? old : next))
  }, [])

  // Before every paint, because the text above the wall can change height with the language.
  useLayoutEffect(measure)
  useLayoutEffect(() => {
    addEventListener('resize', measure)
    void document.fonts?.ready.then(measure)
    return () => removeEventListener('resize', measure)
  }, [measure])

  const room = size ?? GUESS
  const hung = useMemo(() => hangUp(posts, (post) => shapeOf(post.media[0]), room), [posts, room])
  return (
    <div
      className="wall"
      role="group"
      aria-label={label}
      ref={wall}
      style={size?.slim ? { minHeight: size.height } : undefined}
    >
      <div
        className="wall-rows"
        style={{ width: `${(100 * hung.width) / room.width}%`, aspectRatio: `${hung.width} / ${hung.height}` }}
      >
        {hung.rows.map(({ items, height }, i) => (
          <div className="row" key={i} style={{ '--share': height } as CSSProperties}>
            {items.map((post) => (
              <Tile
                key={post.id}
                post={post}
                to={to(post)}
                turn={posts.indexOf(post)}
                of={posts.length}
                seen={seen}
                late={late}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
