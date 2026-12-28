import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { flushSync } from 'react-dom'
import { disciplineNames } from '~/data/disciplines'
import type { PageOwner, Post } from '~/data/types'
import { pictureState, type Rect } from '~/garis/engine'
import { calm, clamp, isDrawing, lerp, span, type Scene } from '~/garis/stage'
import { useScene } from '~/garis/use-scene'
import { useLanguage } from '~/i18n'
import { carry, layerOf, spotOf, type Spot } from '~/lib/carry'
import { drawn, framesOf, opens, playsAlone, providerFor, shapeOf, type Frame, type MediaRef } from '~/lib/media'
import { EASE } from '~/lib/motion'
import { titleOf } from '~/lib/portfolio'
import { QUIET, scrollSteps } from '~/lib/scroll-steps'
import { Sign } from './icons'
import { MediaImage } from './media-image'
import { ShareButton } from './share-button'
import { Smiles } from './smiles'
import { TapSmiles } from './tap-smiles'

const onWall = (id: string) => document.querySelector<HTMLElement>(`.tile[data-post="${CSS.escape(id)}"]`)

/** How pictures turned out once they loaded, for those that nobody had measured. */
const turnedOut = new Map<string, number>()
const ratioOf = (media: MediaRef) => shapeOf(media) ?? turnedOut.get(media.fileId) ?? 1

/** The place for a post's pictures follows the widest of them, so words and pictures share the room well. */
const stageFor = (post: Post) => clamp(Math.max(...framesOf(post.media).map((f) => ratioOf(f.cover))), 0.56, 1.78)

/** Where a whole picture fits in the middle of a frame. */
const whole = (ratio: number, w: number, h: number): Rect => {
  const wide = Math.min(w, h * ratio)
  return [w / 2, h / 2, wide, wide / ratio]
}

/** Which part of a post is on the stage. */
interface Shot {
  post: Post
  at: number
}
const keyOf = ({ post, at }: Shot) => `${post.id}/${at}`
const frameOf = ({ post, at }: Shot): Frame => {
  const frames = framesOf(post.media)
  return frames[at] ?? frames[0]!
}

/**
 * Carries a picture between its place on the wall and its place in the window.
 * With `first`, it leaves as that picture and arrives as the other.
 */
function fly(root: HTMLElement, image: HTMLImageElement, from: Spot, to: Spot, first?: HTMLImageElement | null) {
  const el = document.createElement('div')
  el.className = 'fly'
  const layers = [image, ...(first ? [first] : [])].map((it) => {
    const copy = it.cloneNode() as HTMLImageElement
    copy.removeAttribute('style')
    copy.alt = ''
    copy.loading = 'eager'
    copy.decoding = 'sync'
    return { ...layerOf(it), el: copy }
  })
  el.append(...layers.map((it) => it.el))
  Object.assign(el.style, {
    left: `${to.left}px`,
    top: `${to.top}px`,
    width: `${to.width}px`,
    height: `${to.height}px`,
  })
  root.append(el)
  layers[1]?.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: 120, fill: 'both' })
  return { el, finished: carry(el, layers, from, to, 720) }
}

/** What is drawn while one picture melts into the next. */
interface Melt {
  from: MediaRef
  to: MediaRef
  f: number
}

function meltScene(frame: RefObject<HTMLElement | null>, melt: RefObject<Melt | null>): Scene {
  return {
    step(dt) {
      const m = melt.current
      if (!m) return false
      const states = [pictureState(drawn(m.from)), pictureState(drawn(m.to))]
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
      const a = whole(ratioOf(m.from), w, h)
      const b = whole(ratioOf(m.to), w, h)
      // The edge of the first picture stretches into the edge of the second.
      const k = span(m.f, 0.1, 0.9)
      const x = (w - lerp(a[2], b[2], k)) / 2
      const y = (h - lerp(a[3], b[3], k)) / 2
      view.canvas.style.clipPath = `inset(${y.toFixed(1)}px ${x.toFixed(1)}px round var(--corner))`
      view.draw({
        pitch: clamp(w / 110, 3.6, 5.6),
        mix: m.f,
        a: { picture: drawn(m.from), fill: 1 - span(m.f, 0, 0.45), rect: a },
        b: { picture: drawn(m.to), fill: span(m.f, 0.55, 1), rect: b },
      })
    },
  }
}

/** What a hand can do with the open post right now. */
interface Hand {
  /** To the next picture, and after the last one to the next post. */
  turn: (by: number) => void
  /** To the next picture of the same post, side by side. */
  slide: (by: number) => void
  close: () => void
  /** Whether the same post has a picture on that side. */
  beside: (by: number) => boolean
  files: number
}

/** Pictures of one post stand this far apart. The same as `--apart` in garis.css. */
const APART = 24

/**
 * A finger pushes the pictures of a post along, one by one, and after the last one the next post comes.
 * Pulled down, the post goes back to the wall. A mouse can drag the pictures too.
 * A wheel or a touchpad only moves between the pictures of this post.
 */
function gestures(root: HTMLElement, pic: HTMLElement, hand: RefObject<Hand>): () => void {
  const leaf = root.querySelector<HTMLElement>('.leaf')!
  const veil = root.querySelector<HTMLElement>('.veil')!
  const quit = new AbortController()
  const on = { signal: quit.signal }
  const wide = () => pic.classList.contains('wide')

  /** The pictures follow a finger. Where there is no other picture, the one that is there only gives a little. */
  const lean = (dx: number) => {
    const room = pic.clientWidth + APART
    const next = !!dx && hand.current.beside(dx < 0 ? 1 : -1)
    pic.style.setProperty('--drag', next ? `${clamp(dx, -room, room)}px` : '0px')
    pic.style.translate = next || !dx ? '' : `${dx * 0.3}px 0`
  }
  const rest = () => {
    root.classList.remove('pull')
    leaf.style.translate = pic.style.translate = veil.style.opacity = ''
    pic.style.removeProperty('--drag')
  }

  let pull: { id: number; x: number; y: number; at: number; mouse: boolean; words: boolean; way?: 'x' | 'y' } | undefined
  const end = (e: PointerEvent) => {
    if (!pull || e.pointerId !== pull.id) return
    const { way, x, y, at, mouse } = pull
    const dx = e.clientX - x
    const dy = e.clientY - y
    const quick = performance.now() - at < 260
    pull = undefined
    pic.classList.remove('held')
    const by = dx < 0 ? 1 : -1
    const far = Math.abs(dx) > Math.min(70, pic.clientWidth * 0.2) || (quick && Math.abs(dx) > 30)
    const beside = hand.current.beside(by)
    // The next picture takes over right where the finger let go.
    if (e.type === 'pointerup' && way === 'x' && far && beside) hand.current.slide(by)
    rest()
    if (e.type === 'pointercancel' || mouse) return
    if (way === 'x' && far && !beside) hand.current.turn(by)
    if (way === 'y' && (dy > 120 || (quick && dy > 40))) {
      leaf.style.translate = `0 ${dy}px`
      hand.current.close()
    }
  }
  leaf.addEventListener(
    'pointerdown',
    (e) => {
      const el = e.target as Element
      const mouse = e.pointerType === 'mouse'
      const words = !pic.contains(el)
      if (!e.isPrimary || e.button || wide() || el.closest(words ? 'a, button' : 'a')) return
      if (mouse && (words || hand.current.files < 2)) return
      pull = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), mouse, words }
    },
    on,
  )
  leaf.addEventListener(
    'pointermove',
    (e) => {
      if (!pull || e.pointerId !== pull.id) return
      const dx = e.clientX - pull.x
      const dy = e.clientY - pull.y
      if (!pull.way && Math.hypot(dx, dy) > 8) {
        pull.way = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
        // Up and down belongs to the words when they are what is touched, and means nothing to a mouse.
        if (pull.way === 'y' && (pull.words || pull.mouse)) {
          pull = undefined
          return
        }
        root.classList.add('pull')
        if (pull.mouse) pic.classList.add('held')
        // From here on it is a push. Letting go above the play button doesn't press it.
        leaf.setPointerCapture(e.pointerId)
      }
      if (pull.way === 'x') lean(dx)
      if (pull.way === 'y') {
        const d = dy > 0 ? dy : dy * 0.15
        leaf.style.translate = `0 ${d}px`
        veil.style.opacity = String(1 - clamp(d / 700))
      }
    },
    on,
  )
  leaf.addEventListener('pointerup', end, on)
  leaf.addEventListener('pointercancel', end, on)
  // Without this, a browser may carry off a copy of the picture instead.
  pic.addEventListener('dragstart', (e) => e.preventDefault(), on)

  const feel = scrollSteps()
  let settle: ReturnType<typeof setTimeout> | undefined
  leaf.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || pull || wide() || hand.current.files < 2) return
      // Shift turns a wheel sideways, and not every browser says so.
      const sideways = e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)
      // Up and down over the words scrolls the words.
      if (!sideways && !pic.contains(e.target as Node)) return
      // A push to the side would also leave the page in some browsers.
      e.preventDefault()
      const line = e.deltaMode ? 40 : 1
      const { step, by } = feel((sideways && e.deltaX ? e.deltaX : e.deltaY) * line, e.timeStamp, pic.clientWidth)
      clearTimeout(settle)
      if (step && hand.current.beside(step)) hand.current.slide(step)
      if (step || !by) rest()
      else {
        root.classList.add('pull')
        lean(hand.current.beside(Math.sign(by)) ? -by : -by * 0.5)
        settle = setTimeout(rest, QUIET)
      }
    },
    { ...on, passive: false },
  )
  return () => {
    clearTimeout(settle)
    quit.abort()
  }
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
  /** Nobody can Smile at a preview. Something else can take that place. */
  preview?: boolean
  action?: ReactNode
}

/** Lets something fill the whole screen. Where a browser can't do that, such as on an iPhone, it fills the page. */
function useWide(frame: RefObject<HTMLElement | null>) {
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const change = () => setWide(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])
  const widen = async (lying: boolean) => {
    setWide(true)
    try {
      await frame.current!.requestFullscreen({ navigationUI: 'hide' })
      // A phone turns a wide video by itself, so nobody has to unlock its rotation first.
      const turning = screen.orientation as ScreenOrientation & { lock?: (way: string) => Promise<void> }
      if (lying) await turning.lock?.('landscape')
    } catch {
      // It fills the page instead, or stays upright.
    }
  }
  const shrink = () => {
    setWide(false)
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  }
  return { wide, widen, shrink }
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

/** One picture, whole and with its own corners. A video, a sound or a PDF waits behind a button. */
function Still({
  frame: { file, cover },
  alt,
  here,
  near,
  playing,
  onPlay,
}: {
  frame: Frame
  alt: string
  /** The one to look at. */
  here: boolean
  /** Next to it, so its picture is fetched ahead of time. */
  near: boolean
  playing: boolean
  onPlay: () => void
}) {
  const { t } = useLanguage()
  const [ratio, setRatio] = useState(() => ratioOf(cover))
  const wanted = useRef(false)
  wanted.current ||= near
  return (
    <div className={here ? 'shot here' : 'shot'} inert={!here} style={{ '--ratio': ratio } as CSSProperties}>
      {wanted.current && (
        <MediaImage
          media={cover}
          alt={alt}
          decoding="sync"
          onLoad={({ currentTarget: { naturalWidth: w, naturalHeight: h } }) => {
            if (shapeOf(cover) || !w || !h) return
            turnedOut.set(cover.fileId, w / h)
            setRatio(w / h)
          }}
          fallback={
            opens(file) ? null : (
              <div className="lost">
                <p>{t.post.tryLater}</p>
              </div>
            )
          }
        />
      )}
      {opens(file) && (
        <button
          type="button"
          className={file.type === 'other' ? 'play reads' : 'play'}
          aria-label={t.post.play[file.type as 'video']}
          tabIndex={playing ? -1 : undefined}
          onClick={onPlay}
        >
          {/* One line runs around it: once when it is pointed at, and on and on while the player is on its way. */}
          <svg className="rim" viewBox="0 0 76 76" aria-hidden="true" focusable="false">
            <circle cx="38" cy="38" r="36.5" />
            <circle className="run" cx="38" cy="38" r="36.5" pathLength="1" />
          </svg>
          <Sign of={file.type === 'other' ? 'page' : 'play'} />
        </button>
      )}
    </div>
  )
}

/** The media host's own player. In a small place it is laid out larger and drawn smaller, so that its buttons fit. */
function Player({
  media,
  wide,
  onReady,
  onNook,
  children,
}: {
  media: MediaRef
  wide: boolean
  onReady: () => void
  /** Tells whether a corner covers the way to the media host. If so, `children` stand on it. */
  onNook: (is: boolean) => void
  children: ReactNode
}) {
  const { t } = useLanguage()
  const place = useRef<HTMLDivElement>(null)
  const [nook, setNook] = useState(0)
  const ready = useRef(onReady)
  ready.current = onReady
  useEffect(() => {
    // Whatever happens to it, the picture never waits in front of it for long.
    const enough = setTimeout(() => ready.current(), 6000)
    return () => clearTimeout(enough)
  }, [])
  // The whole screen shows every button. So does a video whose shape is a guess: cutting could cost some of its picture.
  const trim = media.type === 'video' && !wide && !!shapeOf(media)
  useLayoutEffect(() => {
    const el = place.current!
    const finger = matchMedia('(pointer: coarse)')
    const fit = () => {
      const { clientWidth: width, clientHeight: height } = el
      if (!width || !height) return
      const size = providerFor(media).playerSize({ width, height }, finger.matches, trim)
      el.style.setProperty('--wide', `${size.width}px`)
      el.style.setProperty('--tall', `${size.height}px`)
      el.style.setProperty('--fit', String(width / size.width))
      const covered = Math.ceil((size.wayOut * width) / size.width)
      setNook(covered)
      onNook(covered > 0)
    }
    fit()
    const size = new ResizeObserver(fit)
    size.observe(el)
    return () => size.disconnect()
  }, [media, trim])
  return (
    <div className="player" ref={place}>
      <iframe
        src={providerFor(media).embedUrl(media)}
        title={t.post.play[media.type as 'video']}
        allow="autoplay; fullscreen"
        allowFullScreen
        // Nothing in here can open another page. So visitors stay, whatever the media host puts in its player.
        sandbox="allow-scripts allow-same-origin allow-presentation"
        onLoad={onReady}
      />
      {nook > 0 && (
        <div className="nook" style={{ '--nook': `${nook}px` } as CSSProperties}>
          {children}
        </div>
      )}
    </div>
  )
}

/** One post, opened over the page: its pictures, its story, and what it was made with. */
export function PostWindow({ person, post, posts, closing, onTurn, onClose, onGone, preview, action }: Props) {
  const { lang, t, way } = useLanguage()
  const dialog = useRef<HTMLDialogElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const reel = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const words = useRef<HTMLDivElement>(null)
  const melt = useRef<Melt | null>(null)
  // Every post opens with its first picture.
  const [spot, setSpot] = useState({ id: post.id, at: 0 })
  const frames = framesOf(post.media)
  const at = spot.id === post.id && frames[spot.at] ? spot.at : 0
  const shot: Shot = { post, at }
  const key = keyOf(shot)
  // The words and the sharp picture change a moment after the drawing starts to cover them.
  const [told, setTold] = useState(post)
  const [pictured, setPictured] = useState(shot)
  const [playing, setPlaying] = useState('')
  // What plays comes in once it is there. Until then, the picture stays.
  const [ready, setReady] = useState(false)
  // Whether the player has a corner of the page on it. The button for the whole screen stands there.
  const [nook, setNook] = useState(false)
  const { wide, widen, shrink } = useWide(frame)

  useScene(canvas, () => meltScene(frame, melt), 1.6e6)

  // Opening: the picture grows out of its place on the wall.
  useLayoutEffect(() => {
    const el = dialog.current!
    const pic = frame.current!
    const page = document.documentElement
    el.showModal()
    el.querySelector<HTMLElement>('.shut')?.focus({ preventScroll: true })
    // Room for a scroll bar that is about to go. Phones and Macs have none, and then the whole page can stay as it is.
    const bar = innerWidth - page.clientWidth
    if (bar) page.style.setProperty('--gap', `${bar}px`)
    page.classList.add('held')
    const tile = onWall(post.id)
    const image = tile?.querySelector('img')
    let flying: ReturnType<typeof fly> | undefined
    if (tile && image && !calm.matches) {
      const leaf = el.querySelector<HTMLElement>('.leaf')!
      const place = pic.querySelector('.shot.here')!
      const from = spotOf(tile)
      leaf.style.cssText = 'transition:none;transform:none'
      const to = spotOf(place)
      leaf.style.cssText = ''
      void leaf.offsetWidth
      pic.style.visibility = tile.style.visibility = 'hidden'
      flying = fly(el, image, from, to)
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

  // From one picture to the next, it melts into lines and out again.
  const showing = useRef(shot)
  useEffect(() => {
    const before = showing.current
    if (keyOf(before) === key) return
    showing.current = shot
    setPlaying('')
    shrink()
    const cut = calm.matches || !isDrawing()
    if (!cut) melt.current = { from: frameOf(before).cover, to: frameOf(shot).cover, f: 0 }
    let gone = false
    const next = new Image()
    next.crossOrigin = 'anonymous'
    next.referrerPolicy = 'no-referrer'
    next.src = drawn(frameOf(shot).cover)[0] ?? ''
    // Swap the sharp picture only once the drawing covers it.
    const swap = () => {
      if (gone) return
      if (isDrawing() && melt.current && melt.current.f < 0.1) setTimeout(swap, 40)
      else {
        // The drawing covers it, so nothing has to slide.
        reel.current!.classList.remove('slip')
        setPictured(shot)
      }
    }
    void next
      .decode()
      .catch(() => {})
      .then(swap)
    if (before.post.id === post.id) {
      return () => {
        gone = true
      }
    }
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
      // Someone who turns on quickly still gets the right words.
      setTold(post)
      tale.classList.remove('turn')
    }
  }, [key])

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
    setPlaying('')
    if (calm.matches) {
      gone()
      return
    }
    el.classList.remove('in')
    el.style.pointerEvents = 'none'
    const image = tile?.querySelector('img')
    const place = pic.querySelector('.shot.here')
    const back =
      tile && image && place
        ? fly(el, image, spotOf(place), spotOf(tile), at ? place.querySelector('img') : undefined)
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

  // Through the pictures of a post first, and then on to the next post.
  const files = frames.length
  const here = posts.findIndex((p) => p.id === post.id)
  const inside = (by: number) => !!frames[at + by] || (files > 1 && posts.length < 2)
  const turn = (by: number) => {
    if (inside(by)) return setSpot({ id: post.id, at: (at + by + files) % files })
    const next = posts[(here + by + posts.length) % posts.length]
    if (next && next.id !== post.id) onTurn(next)
  }
  /** The pictures already stand side by side, so there is nothing to melt. */
  const slide = (by: number) => {
    const next = { post, at: at + by }
    showing.current = next
    melt.current = null
    frame.current!.classList.remove('melt')
    reel.current!.classList.add('slip')
    reel.current!.parentElement!.animate({ '--blur-edge': ['44px', '44px', '0px'], offset: [0.12, 0.5, 1] }, 800)
    shrink()
    // Right away, so that they glide on from where the hand left them.
    flushSync(() => {
      setPlaying('')
      setSpot({ id: post.id, at: next.at })
      setPictured(next)
    })
  }
  const hand = useRef<Hand>(null!)
  hand.current = { turn, slide, close: onClose, beside: (by) => !!frames[at + by], files }
  useEffect(() => gestures(dialog.current!, frame.current!, hand), [])
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') turn(1)
    if (e.key === 'ArrowLeft') turn(-1)
  }

  const kit = [...told.gear, ...told.software].join(', ')
  const plays = playing === key
  const { file: current, cover } = frameOf(shot)

  const play = () => {
    setReady(false)
    setPlaying(key)
  }
  // A video starts by itself once its picture has arrived, but only where it may be heard.
  const arrived = keyOf(pictured) === key && !closing
  useEffect(() => {
    if (!arrived || !playsAlone(current)) return
    const wait = setTimeout(play, 850)
    return () => clearTimeout(wait)
  }, [arrived, key])

  const resize = (
    <button
      type="button"
      className="orb widen"
      aria-label={wide ? t.post.small : t.post.wide}
      autoFocus={wide}
      onClick={() => (wide ? shrink() : void widen(ratioOf(current) > 1))}
    >
      <Sign of={wide ? 'small' : 'wide'} />
    </button>
  )

  const strip = framesOf(pictured.post.media)
  // On the way to another post, a tap could mean either of the two.
  const settled = told.id === post.id && pictured.post.id === post.id
  return (
    <dialog
      className="post"
      ref={dialog}
      aria-label={titleOf(person, post)}
      style={{ '--stage': stageFor(post) } as CSSProperties}
      onKeyDown={keys}
      onCancel={(e) => {
        e.preventDefault()
        if (wide) shrink()
        else onClose()
      }}
    >
      <div className="veil" onClick={onClose} />
      <div className="leaf">
        <div
          className={['big-pic', files > 1 && 'several', plays && 'plays', plays && ready && 'ready', plays && wide && 'wide'].filter(Boolean).join(' ')}
          ref={frame}
          style={{ '--shape': ratioOf(plays ? current : cover) } as CSSProperties}
        >
          <div className="strip" key={pictured.post.id}>
            <div className="reel slip" ref={reel} style={{ '--at': pictured.at } as CSSProperties}>
              {strip.map((it, i) => (
                <div className="slide" key={it.file.fileId}>
                  <Still
                    frame={it}
                    here={i === pictured.at}
                    near={Math.abs(i - pictured.at) < 2}
                    alt={[
                      disciplineNames(pictured.post.disciplines, lang),
                      pictured.post.client,
                      strip.length > 1 && t.post.ofFiles(i + 1, strip.length),
                    ]
                      .filter(Boolean)
                      .join(', ')}
                    playing={plays}
                    onPlay={play}
                  />
                </div>
              ))}
            </div>
          </div>
          <canvas ref={canvas} aria-hidden="true" />
          {plays && (
            // Only Google Drive itself can show these. It comes in when a post with a video opens, or when someone asks for it.
            <Player key={key} media={current} wide={wide} onReady={() => setReady(true)} onNook={setNook}>
              {resize}
            </Player>
          )}
          {files > 1 && !(plays && wide) && (
            <div className="pips" aria-hidden="true">
              {frames.map(({ file }, i) => (
                <i key={file.fileId} className={i === at ? 'on' : undefined} />
              ))}
            </div>
          )}
          {!preview && <TapSmiles post={post} pic={frame} ready={settled && !closing} />}
        </div>
        <div className="tale">
          <div className="words" aria-live="polite" ref={words}>
            <p className={told.caption ? 'kind' : 'text'}>{disciplineNames(told.disciplines, lang)}</p>
            {told.caption && (
              <p className="text" lang={told.lang}>
                {told.caption}
              </p>
            )}
            {(told.client || kit) && (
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
            )}
          </div>
          <div className="foothold">
            {preview ? action : <Smiles post={told} />}
            {!preview && (
              <ShareButton
                small
                title={titleOf(person, post)}
                path={way(`/people/${person.username}/${post.id}`)}
                label={t.share.post}
              />
            )}
            {(posts.length > 1 || files > 1) && (
              <div className="turns">
                <button
                  type="button"
                  className="orb"
                  aria-label={inside(-1) ? t.post.previousPicture : t.post.previous}
                  onClick={() => turn(-1)}
                >
                  <Sign of="back" />
                </button>
                {posts.length > 1 && <Place at={here} of={posts.length} />}
                <button
                  type="button"
                  className="orb"
                  aria-label={inside(1) ? t.post.nextPicture : t.post.next}
                  onClick={() => turn(1)}
                >
                  <Sign of="on" />
                </button>
              </div>
            )}
          </div>
        </div>
        {plays && !nook && !wide && resize}
        <button type="button" className="orb shut" aria-label={t.post.close} onClick={onClose}>
          <Sign of="shut" />
        </button>
      </div>
    </dialog>
  )
}
