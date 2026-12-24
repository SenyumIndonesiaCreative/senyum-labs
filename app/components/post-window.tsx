import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
} from 'react'
import { disciplineName } from '~/data/disciplines'
import type { PageOwner, Post } from '~/data/types'
import { cover, pictureState } from '~/garis/engine'
import { calm, clamp, isLive, span, type Scene } from '~/garis/stage'
import { useScene } from '~/garis/use-scene'
import { useLanguage } from '~/i18n'
import { picture, providerFor } from '~/lib/media'
import { EASE } from '~/lib/motion'
import { Sign } from './icons'
import { MediaImage } from './media-image'
import { SmileButton } from './smile-button'

/** Until Phase 5 saves them, Smiles last as long as the page stays open. */
const smiled = new Set<string>()

const onWall = (id: string) => document.querySelector<HTMLElement>(`.tile[data-post="${CSS.escape(id)}"]`)
const roundness = (el: Element) => getComputedStyle(el).borderRadius

/** Carries a picture between its place on the wall and its place in the window. */
function fly(root: HTMLElement, image: HTMLImageElement, from: DOMRect, to: DOMRect, r0: string, r1: string) {
  const at = (r: DOMRect, borderRadius: string) => ({
    left: `${r.left}px`,
    top: `${r.top}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
    borderRadius,
  })
  const el = document.createElement('div')
  el.className = 'fly'
  const copy = image.cloneNode() as HTMLImageElement
  copy.alt = ''
  copy.decoding = 'sync'
  el.append(copy)
  Object.assign(el.style, at(to, r1))
  root.append(el)
  const move = el.animate([at(from, r0), at(to, r1)], { duration: 720, easing: 'cubic-bezier(.3,0,.1,1)' })
  return {
    el,
    finished: move.finished.then(
      () => {},
      () => {},
    ),
  }
}

/** What is drawn while one post's picture melts into the next. */
interface Melt {
  from: readonly string[]
  to: readonly string[]
  f: number
}

function meltScene(frame: RefObject<HTMLElement | null>, melt: RefObject<Melt | null>): Scene {
  return {
    step(dt) {
      const m = melt.current
      if (!m) return false
      const states = [pictureState(m.from), pictureState(m.to)]
      if (states.includes('failed')) m.f = 1
      else if (states.every((s) => s === 'ready')) {
        m.f = Math.min(1, m.f + dt / 1.15)
        frame.current?.classList.add('melt')
      }
      if (m.f >= 1) {
        melt.current = null
        frame.current?.classList.remove('melt')
      }
      return true
    },
    paint(view) {
      const m = melt.current
      if (!m) return
      const { w, h } = view
      view.draw({
        pitch: clamp(w / 110, 3.6, 5.6),
        mix: m.f,
        a: { picture: m.from, fill: 1 - span(m.f, 0, 0.45), rect: cover(m.from, w, h) },
        b: { picture: m.to, fill: span(m.f, 0.55, 1), rect: cover(m.to, w, h) },
      })
    },
  }
}

/** On a touch screen, the picture can be pushed aside to turn, or pulled down to put it back. */
function swipes(root: HTMLElement, pic: HTMLElement, turn: (by: number) => void, close: () => void): () => void {
  const leaf = root.querySelector<HTMLElement>('.leaf')!
  const veil = root.querySelector<HTMLElement>('.veil')!
  const quit = new AbortController()
  const on = { signal: quit.signal }
  let pull: { x: number; y: number; at: number; way?: 'x' | 'y' } | undefined
  const end = (e: PointerEvent) => {
    if (!pull) return
    const { way, x, y, at } = pull
    const dx = e.clientX - x
    const dy = e.clientY - y
    const quick = performance.now() - at < 260
    pull = undefined
    root.classList.remove('pull')
    leaf.style.translate = pic.style.translate = veil.style.opacity = ''
    if (e.type === 'pointercancel') return
    if (way === 'y' && (dy > 120 || (quick && dy > 40))) {
      leaf.style.translate = `0 ${dy}px`
      close()
    }
    if (way === 'x' && (Math.abs(dx) > 70 || (quick && Math.abs(dx) > 30))) turn(dx < 0 ? 1 : -1)
  }
  pic.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'mouse' || !e.isPrimary || (e.target as Element).closest('a')) return
      pull = { x: e.clientX, y: e.clientY, at: performance.now() }
      pic.setPointerCapture(e.pointerId)
    },
    on,
  )
  pic.addEventListener(
    'pointermove',
    (e) => {
      if (!pull) return
      const dx = e.clientX - pull.x
      const dy = e.clientY - pull.y
      if (!pull.way && Math.hypot(dx, dy) > 8) {
        pull.way = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
        root.classList.add('pull')
      }
      if (pull.way === 'x') pic.style.translate = `${dx * 0.3}px 0`
      if (pull.way === 'y') {
        const d = dy > 0 ? dy : dy * 0.15
        leaf.style.translate = `0 ${d}px`
        veil.style.opacity = String(1 - clamp(d / 700))
      }
    },
    on,
  )
  pic.addEventListener('pointerup', end, on)
  pic.addEventListener('pointercancel', end, on)
  return () => quit.abort()
}

interface Props {
  person: PageOwner
  post: Post
  /** The posts now on the wall, for the previous and next buttons. */
  posts: readonly Post[]
  /** True once the address no longer names a post: the picture flies home, then `onGone` is called. */
  closing: boolean
  onTurn: (post: Post) => void
  onClose: () => void
  onGone: () => void
}

/** Where the open post is among the others: a short line for each, or one thin line with a piece that slides along it. */
function Place({ at, of }: { at: number; of: number }) {
  if (of > 8) {
    return (
      <div className="at many" aria-hidden="true" style={{ '--at': at / (of - 1), '--of': of } as CSSProperties}>
        <b />
      </div>
    )
  }
  return (
    <div className="at" aria-hidden="true">
      {Array.from({ length: of }, (_, i) => (
        <i key={i} className={i === at ? 'on' : undefined} />
      ))}
    </div>
  )
}

/** One post, opened over the page: its picture, its story, and what it was made with. */
export function PostWindow({ person, post, posts, closing, onTurn, onClose, onGone }: Props) {
  const { lang, t } = useLanguage()
  const dialog = useRef<HTMLDialogElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const words = useRef<HTMLDivElement>(null)
  const melt = useRef<Melt | null>(null)
  // The words and the sharp picture change a moment after the drawing starts to cover them.
  const [told, setTold] = useState(post)
  const [pictured, setPictured] = useState(post)
  const [, setSmiles] = useState(0)

  useScene(canvas, () => meltScene(frame, melt), 1.6e6)

  // Opening: the picture grows out of its place on the wall.
  useLayoutEffect(() => {
    const el = dialog.current!
    const pic = frame.current!
    const page = document.documentElement
    el.showModal()
    el.querySelector<HTMLElement>('.shut')?.focus({ preventScroll: true })
    page.style.setProperty('--gap', `${innerWidth - page.clientWidth}px`)
    page.classList.add('held')
    const tile = onWall(post.id)
    const image = tile?.querySelector('img')
    let flying: ReturnType<typeof fly> | undefined
    if (tile && image && !calm.matches) {
      const leaf = el.querySelector<HTMLElement>('.leaf')!
      const from = tile.getBoundingClientRect()
      const round = roundness(tile)
      leaf.style.cssText = 'transition:none;transform:none'
      const to = pic.getBoundingClientRect()
      leaf.style.cssText = ''
      void leaf.offsetWidth
      pic.style.visibility = tile.style.visibility = 'hidden'
      flying = fly(el, image, from, to, round, roundness(pic))
      void flying.finished.then(() => {
        pic.style.visibility = tile.style.visibility = ''
        flying!.el.remove()
      })
      words.current!.animate(
        [
          { opacity: 0, translate: '0 26px' },
          { opacity: 1, translate: '0 0' },
        ],
        { duration: 900, delay: 220, fill: 'backwards', easing: EASE },
      )
    }
    void el.offsetWidth
    el.classList.add('in')
    return () => {
      page.classList.remove('held')
      page.style.removeProperty('--gap')
      if (tile) tile.style.visibility = ''
      el.close()
    }
  }, [])

  // From one post to the next, the picture melts into lines and out again.
  const showing = useRef(post)
  useEffect(() => {
    if (showing.current === post) return
    const from = picture(showing.current.media[0])
    const to = picture(post.media[0])
    showing.current = post
    const cut = calm.matches || !isLive()
    if (!cut) melt.current = { from, to, f: 0 }
    let gone = false
    const next = new Image()
    next.referrerPolicy = 'no-referrer'
    next.src = to[0] ?? ''
    // Swap the sharp picture only once the drawing covers it.
    const swap = () => {
      if (gone) return
      if (melt.current && melt.current.f < 0.1) setTimeout(swap, 40)
      else setPictured(post)
    }
    void next
      .decode()
      .catch(() => {})
      .then(swap)
    const tale = words.current!.parentElement!
    tale.classList.add('turn')
    const tell = setTimeout(
      () => {
        setTold(post)
        tale.scrollTop = 0
        tale.classList.remove('turn')
      },
      cut ? 0 : 280,
    )
    return () => {
      gone = true
      clearTimeout(tell)
    }
  }, [post])

  // Closing: the picture flies back to its place on the wall.
  useEffect(() => {
    if (!closing) return
    const el = dialog.current!
    const pic = frame.current!
    const tile = onWall(post.id)
    let cancelled = false
    const gone = () => {
      if (cancelled) return
      el.close()
      onGone()
      if (tile) {
        tile.style.visibility = ''
        tile.focus({ preventScroll: true })
      }
    }
    melt.current = null
    if (calm.matches) {
      gone()
      return
    }
    el.classList.remove('in')
    el.style.pointerEvents = 'none'
    const image = tile?.querySelector('img')
    const back =
      tile && image
        ? fly(el, image, pic.getBoundingClientRect(), tile.getBoundingClientRect(), roundness(pic), roundness(tile))
        : undefined
    if (tile && back) tile.style.visibility = pic.style.visibility = 'hidden'
    const wait = back?.finished ?? new Promise<void>((done) => setTimeout(done, 600))
    void wait.then(gone)
    // Opened again before it had closed.
    return () => {
      cancelled = true
      back?.el.remove()
      el.style.pointerEvents = pic.style.visibility = ''
      el.querySelector<HTMLElement>('.leaf')!.style.translate = ''
      if (tile) tile.style.visibility = ''
      el.classList.add('in')
    }
  }, [closing])

  const turn = (by: number) => {
    const next = posts[(posts.indexOf(post) + by + posts.length) % posts.length]
    if (next && next !== post) onTurn(next)
  }
  const hand = useRef({ turn, close: onClose })
  hand.current = { turn, close: onClose }
  useEffect(
    () =>
      swipes(
        dialog.current!,
        frame.current!,
        (by) => hand.current.turn(by),
        () => hand.current.close(),
      ),
    [],
  )
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') turn(1)
    if (e.key === 'ArrowLeft') turn(-1)
  }

  const isSmiled = smiled.has(told.id)
  const smile = () => {
    if (isSmiled) smiled.delete(told.id)
    else smiled.add(told.id)
    setSmiles((n) => n + 1)
  }

  const kit = [...told.gear, ...told.software].join(', ')
  const file = providerFor(pictured.media[0]).externalUrl(pictured.media[0])
  return (
    <dialog
      className="post"
      ref={dialog}
      aria-label={[person.name, post.client].filter(Boolean).join(', ')}
      onKeyDown={keys}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div className="veil" onClick={onClose} />
      <div className="leaf">
        <div className="big-pic" ref={frame}>
          <MediaImage
            key={pictured.id}
            media={pictured.media[0]}
            alt={[disciplineName(pictured.discipline, lang), pictured.client].filter(Boolean).join(', ')}
            decoding="sync"
            fallback={
              <div className="lost">
                <p>{t.post.noPicture}</p>
                <a className="pill" href={file} target="_blank" rel="noreferrer">
                  {t.post.openFile}
                </a>
              </div>
            }
          />
          <canvas ref={canvas} aria-hidden="true" />
        </div>
        <div className="tale">
          <div className="words" aria-live="polite" ref={words}>
            <p className="kind">{disciplineName(told.discipline, lang)}</p>
            <p className="text" lang={told.lang}>
              {told.caption}
            </p>
            <dl>
              {told.client && (
                <>
                  <dt>{t.post.client}</dt>
                  <dd lang={told.lang}>{told.client}</dd>
                </>
              )}
              {kit && (
                <>
                  <dt>{t.post.madeWith}</dt>
                  <dd lang={told.lang}>{kit}</dd>
                </>
              )}
            </dl>
          </div>
          <div className="foothold">
            <SmileButton label={t.post.smile} count={told.smiles + Number(isSmiled)} given={isSmiled} onGive={smile} />
            {posts.length > 1 && (
              <div className="turns">
                <button type="button" className="orb" aria-label={t.post.previous} onClick={() => turn(-1)}>
                  <Sign of="back" />
                </button>
                <Place at={posts.indexOf(post)} of={posts.length} />
                <button type="button" className="orb" aria-label={t.post.next} onClick={() => turn(1)}>
                  <Sign of="on" />
                </button>
              </div>
            )}
          </div>
        </div>
        <button type="button" className="orb shut" aria-label={t.post.close} onClick={onClose}>
          <Sign of="shut" />
        </button>
      </div>
    </dialog>
  )
}
