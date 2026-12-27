import { Doing } from './doing'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import type { Darkroom } from '~/house/use-darkroom'
import { useLanguage } from '~/i18n'
import type { Frame as Part, Photo } from '~/portrait'
import { standing } from './portrait'
import { Slide } from './slide'

/** The photo as it is, in the same place as the portrait. It shows while someone moves it. */
function Raw({ photo, part, on }: { photo?: Photo; part?: Part; on: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current!
    if (!photo || !part || !on) return
    const sharp = Math.min(2, devicePixelRatio)
    const w = el.clientWidth
    const h = el.clientHeight
    el.width = w * sharp
    el.height = h * sharp
    const c = el.getContext('2d')!
    const [cx, cy, side] = standing(w, h)
    const k = (side / part.side) * sharp
    c.imageSmoothingQuality = 'high'
    c.drawImage(
      photo.image,
      (cx - side / 2) * sharp - part.x * k,
      (cy - side / 2) * sharp - part.y * k,
      photo.image.width * k,
      photo.image.height * k,
    )
  }, [photo, part, on])
  return <canvas className={on ? 'raw on' : 'raw'} ref={canvas} aria-hidden="true" />
}

/** Lies over the frame while there is a photo: drag to move it, pinch to make it larger. */
export function Mover({ room }: { room: Darkroom }) {
  const m = useLanguage().t.join.portrait
  const { photo, frame, look, busy, change } = room
  const [held, setHeld] = useState(false)
  const hands = useRef(new Map<number, { x: number; y: number }>())
  if (!photo || !frame) return null

  const lay = (e: { currentTarget: HTMLElement }) =>
    frame.side / Math.max(e.currentTarget.clientWidth, e.currentTarget.clientHeight)
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const was = hands.current.get(e.pointerId)
    if (!was) return
    const now = { x: e.clientX, y: e.clientY }
    const others = [...hands.current].filter(([id]) => id !== e.pointerId).map(([, p]) => p)
    hands.current.set(e.pointerId, now)
    const k = lay(e) / (others.length + 1)
    const far = (p: { x: number; y: number }) => Math.hypot(p.x - others[0]!.x, p.y - others[0]!.y) || 1
    const grown = others.length ? Math.log(far(now) / far(was)) / Math.log(1.7) : 0
    change({
      x: look.x - (now.x - was.x) * k,
      y: look.y - (now.y - was.y) * k,
      size: Math.min(1, Math.max(-1, look.size + grown)),
    })
  }
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    hands.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    setHeld(true)
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    hands.current.delete(e.pointerId)
    setHeld(hands.current.size > 0)
  }
  const step = (e: KeyboardEvent<HTMLDivElement>) => {
    const to = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!to) return
    e.preventDefault()
    const k = lay(e) * 8
    change({ x: look.x - to[0]! * k, y: look.y - to[1]! * k })
  }
  return (
    <>
      <Raw photo={photo} part={frame} on={held || busy} />
      <div
        className={held ? 'mover held' : 'mover'}
        role="group"
        tabIndex={0}
        aria-label={m.move}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={step}
      />
    </>
  )
}

/** Chooses a photo. Also takes one that is dropped on it. */
export function PhotoButton({
  line,
  onPhoto,
  children,
}: {
  line?: boolean
  onPhoto: (file: File) => void
  children: ReactNode
}) {
  return (
    <label className={line ? 'pill line pick' : 'pill pick'}>
      <input
        type="file"
        // Naming these kinds makes an iPhone hand over a JPEG instead of its own format.
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0]
          // The same photo can be chosen again.
          e.target.value = ''
          if (file) onPhoto(file)
        }}
      />
      {children}
    </label>
  )
}

/** What stands under the frame: how to choose a photo, and how to make the portrait better. */
export function PortraitTools({
  room,
  has,
  keeping,
  failed,
  onKeep,
}: {
  room: Darkroom
  /** There is already a portrait on the page. */
  has: boolean
  keeping: boolean
  failed: boolean
  onKeep: () => void
}) {
  const m = useLanguage().t.join.portrait
  const { photo, look, print, busy, problem, hint, choose, change } = room
  const word = problem
    ? m.problems[problem]
    : failed
      ? m.notKept
      : busy
        ? m.busy
        : hint
          ? m.hints[hint]
          : photo
            ? m.move
            : has
              ? ''
              : m.tips
  return (
    <div className="tools-under">
      <p className={problem || failed ? 'help wrong' : 'help'} aria-live="polite">
        <span key={word}>{word}</span>
      </p>
      <div className={photo ? 'fold open' : 'fold'} inert={!photo}>
        <div>
          <Slide label={m.size} value={look.size} onChange={(size) => change({ size })} />
          <Slide label={m.light} value={look.light} onChange={(light) => change({ light })} />
        </div>
      </div>
      <div className="acts">
        {photo && (
          <Doing busy={busy} type="button" className="pill" disabled={keeping || !print} onClick={onKeep}>
            {keeping ? m.keeping : m.keep}
          </Doing>
        )}
        <PhotoButton line={!!photo || has} onPhoto={(f) => void choose(f)}>
          {photo || has ? m.another : m.choose}
        </PhotoButton>
      </div>
      <p className="quiet">{m.stays}</p>
    </div>
  )
}
