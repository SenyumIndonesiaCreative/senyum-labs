import { useCallback, useLayoutEffect, useState, type RefObject } from 'react'
import type { Post } from '~/data/types'
import { isAwake } from '~/lib/arrive'
import { inRows, rowsFor } from '~/lib/portfolio'
import { Tile } from './tile'

interface Size {
  width: number
  height: number
  least: number
  slim: boolean
}
/** Before the screen is measured: a guess that is right for most screens. */
const guess = (count: number) => rowsFor(count, 900, 720, 170)
/** What the wall will measure, almost. A right guess saves hanging every picture twice when someone's page opens. */
function expected(): Size | undefined {
  // The page was built with the other guess, and the first visit has to begin with the same one.
  if (!isAwake()) return undefined
  const slim = innerWidth <= 820
  return slim
    ? { width: innerWidth - 28, height: Math.max(390, innerHeight - 330), least: 124, slim }
    : { width: innerWidth * 0.627, height: innerHeight - 112, least: 170, slim }
}

/** Hangs every post so that all of them fit on one screen, or as close to it as there are posts. */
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
    const next = { width: el.clientWidth, height, least: slim ? 124 : 170, slim }
    setSize((old) => (old && old.width === next.width && Math.abs(old.height - height) < 1 ? old : next))
  }, [])

  // Before every paint, because the text above the wall can change height with the language.
  useLayoutEffect(measure)
  useLayoutEffect(() => {
    addEventListener('resize', measure)
    void document.fonts?.ready.then(measure)
    return () => removeEventListener('resize', measure)
  }, [measure])

  const rows = size ? rowsFor(posts.length, size.width, size.height, size.least) : guess(posts.length)
  return (
    <div
      className="wall"
      role="group"
      aria-label={label}
      ref={wall}
      style={size?.slim ? { minHeight: size.height } : undefined}
    >
      {inRows(posts, rows).map((row, i) => (
        <div className="row" key={i}>
          {row.map((post) => (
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
  )
}
