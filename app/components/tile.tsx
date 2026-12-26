import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { disciplineNames } from '~/data/disciplines'
import type { Post } from '~/data/types'
import { cover, pictureState } from '~/garis/engine'
import { calm, clamp, span, type Scene } from '~/garis/stage'
import { useScene } from '~/garis/use-scene'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { drawn, framesOf, isDark, shapeOf } from '~/lib/media'
import { frameShape } from '~/lib/shapes'
import { Sign } from './icons'
import { MediaImage } from './media-image'

/** Lets the person's page know that a post was opened from its own wall, so closing it can go back. */
export interface FromWall {
  fromWall: true
}

const madeWith = (post: Post) => [...post.gear, ...post.software].join(', ')

interface Props {
  post: Post
  /** Where it opens. */
  to: string
  /** Which one it is, of how many. */
  turn: number
  of: number
  seen: Set<string>
  late: number
}

/**
 * One post on the wall: only the picture. Pointing at it, or holding it on a
 * touch screen, shows the client and what it was made with. Opening it tells
 * the story.
 */
export function Tile({ post, to, turn, of, seen, late }: Props) {
  const { lang, t } = useLanguage()
  const tile = useRef<HTMLAnchorElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [done, setDone] = useState(() => seen.has(post.id))
  const [bare, setBare] = useState(done)
  const hold = useRef<ReturnType<typeof setTimeout>>(undefined)
  const held = useRef(false)
  useEffect(() => (seen.has(post.id) ? undefined : arrive(tile.current)), [])

  useScene(
    canvas,
    (): Scene => {
      let f = -turn * Math.min(0.1, 0.8 / of) - (late ? 0.3 : 0)
      let over = seen.has(post.id)
      let work = drawn(post.media[0])
      const finish = () => {
        over = true
        seen.add(post.id)
        setDone(true)
      }
      return {
        step(dt, view) {
          if (over) return false
          // Whether Google's picture is black is known a moment later.
          if (isDark(post.media[0]) === undefined) return false
          work = drawn(post.media[0])
          const state = pictureState(work)
          if (state === 'failed' || calm.matches) finish()
          if (state === 'ready' && tile.current?.classList.contains('in')) f = Math.min(1, f + dt / 1.5)
          if (f >= 1) {
            view.refresh()
            finish()
          }
          return f > 0
        },
        paint(view) {
          const { w, h } = view
          view.draw({
            pitch: clamp(w / 90, 3.4, 5),
            mix: clamp(f * 1.5),
            a: {},
            b: { picture: work, fill: span(f, 0.35, 1), rect: cover(work, w, h) },
          })
        },
      }
    },
    9e5,
  )

  const press = (e: PointerEvent) => {
    held.current = false
    if (e.pointerType !== 'touch') return
    hold.current = setTimeout(() => {
      held.current = true
      tile.current?.classList.add('peek')
    }, 260)
  }
  const release = () => {
    clearTimeout(hold.current)
    tile.current?.classList.remove('peek')
  }
  const kit = madeWith(post)
  const first = post.media[0]
  const plays = framesOf(post.media)[0]!.file.type
  return (
    <Link
      ref={tile}
      className={done ? 'tile done' : 'tile up'}
      // Times a hundred, because shares that add up to less than one would leave a part of the row empty.
      style={{ '--share': 100 * frameShape(shapeOf(first)) } as CSSProperties}
      data-late={late || undefined}
      to={to}
      state={{ fromWall: true } satisfies FromWall}
      preventScrollReset
      draggable={false}
      data-post={post.id}
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
      onContextMenu={(e: MouseEvent) => held.current && e.preventDefault()}
      onClick={(e: MouseEvent) => {
        if (!held.current) return
        held.current = false
        e.preventDefault()
      }}
    >
      <MediaImage
        media={first}
        alt={[disciplineNames(post.disciplines, lang), post.client].filter(Boolean).join(', ')}
        draggable={false}
        decoding="sync"
        // The app itself comes first. Until it is there, nobody sees the pictures.
        loading="lazy"
        fetchPriority="low"
        fallback={<span className="lost">{t.post.noPicture}</span>}
      />
      {(plays === 'video' || plays === 'audio') && (
        <span className="moves-too" aria-hidden="true">
          <Sign of="play" />
        </span>
      )}
      {!bare && <canvas ref={canvas} aria-hidden="true" onTransitionEnd={() => setBare(true)} />}
      {(post.client || kit) && (
        <span className="tag" lang={post.lang}>
          {post.client && (
            <b>
              <span className="vh">{t.post.client}: </span>
              {post.client}
            </b>
          )}
          {kit && (
            <span>
              <span className="vh">{t.post.madeWith}: </span>
              {kit}
            </span>
          )}
        </span>
      )}
    </Link>
  )
}
