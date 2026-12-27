import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { calm, clamp } from '~/garis/stage'
import { goTo, hangPrint, openFilm, printOf, shutFilm, wayTo } from '~/house/film'
import { useLanguage } from '~/i18n'
import { shapeOf, type MediaRef } from '~/lib/media'
import { Sign } from './icons'
import { MediaImage } from './media-image'

/** One push with an arrow, in thousandths of a second: about one picture. */
const STEP = 40
/** How long the window takes to leave. The same as in house.css. */
const LEAVE = 450

const clock = (moment: number) => {
  const tenths = Math.floor(moment / 100)
  return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')}.${tenths % 10}`
}

/** Small pictures from the whole video, side by side. They come in one by one, from the start to the end. */
function Strip({ src, length, shape }: { src: string; length: number; shape: number }) {
  const strip = useRef<HTMLDivElement>(null)
  const [many, setMany] = useState(0)
  useLayoutEffect(() => {
    const { clientWidth: w, clientHeight: h } = strip.current!
    setMany(clamp(Math.round(w / (h * clamp(shape, 0.62, 1.4))), 5, 14))
  }, [])
  useEffect(() => {
    if (!many) return
    // A second pair of eyes, so the large picture never waits for the small ones.
    const film = document.createElement('video')
    let gone = false
    void (async () => {
      await openFilm(film, src)
      for (const [i, canvas] of [...strip.current!.querySelectorAll('canvas')].entries()) {
        await goTo(film, ((i + 0.5) / many) * length)
        if (gone) return
        const sharp = Math.min(2, devicePixelRatio)
        const w = (canvas.width = Math.round(canvas.clientWidth * sharp))
        const h = (canvas.height = Math.round(canvas.clientHeight * sharp))
        const k = Math.max(w / film.videoWidth, h / film.videoHeight)
        const [fw, fh] = [film.videoWidth * k, film.videoHeight * k]
        canvas.getContext('2d')!.drawImage(film, (w - fw) / 2, (h - fh) / 2, fw, fh)
        canvas.classList.add('on')
      }
    })()
      // The line stays empty then, and still does its work.
      .catch(() => {})
      .finally(() => shutFilm(film))
    return () => {
      gone = true
      shutFilm(film)
    }
  }, [many, src])
  return (
    <div className="filmstrip" ref={strip} aria-hidden="true">
      {Array.from({ length: many }, (_, i) => (
        <canvas key={i} />
      ))}
    </div>
  )
}

/** A window in which the author of a video looks for the picture that stands for it. */
export function CoverChooser({
  media,
  first,
  onChoose,
  onClose,
}: {
  media: MediaRef
  /** Whether it is the one on the wall. */
  first: boolean
  /** With a moment, or without one to leave it to the site. */
  onChoose: (moment: number | undefined) => void
  onClose: () => void
}) {
  const { t } = useLanguage()
  const m = t.work.form.film
  const dialog = useRef<HTMLDialogElement>(null)
  const film = useRef<HTMLVideoElement>(null)
  const line = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<'opening' | 'ready' | 'device'>('opening')
  const [problem, setProblem] = useState<'lost' | 'unfit'>()
  const [open, setOpen] = useState<{ src: string; length: number; shape: number }>()
  const [at, setAt] = useState(media.moment ?? 0)
  const [keeping, setKeeping] = useState(false)
  const gone = useRef(false)

  // ---------- The window ----------

  useLayoutEffect(() => {
    const el = dialog.current!
    const page = document.documentElement
    gone.current = false
    el.showModal()
    const bar = innerWidth - page.clientWidth
    if (bar) page.style.setProperty('--gap', `${bar}px`)
    page.classList.add('held')
    void el.offsetWidth
    el.classList.add('in')
    return () => {
      gone.current = true
      page.classList.remove('held')
      page.style.removeProperty('--gap')
      el.close()
    }
  }, [])
  const leave = () => {
    const el = dialog.current!
    if (!el.classList.contains('in')) return
    el.classList.remove('in')
    setTimeout(onClose, calm.matches ? 0 : LEAVE)
  }

  // ---------- The video ----------

  const own = useRef<string>(undefined)
  const load = async (src: string) => {
    const el = film.current!
    setState('opening')
    setProblem(undefined)
    try {
      await openFilm(el, src)
      const length = el.duration * 1000
      // The start is often black, so whoever has no cover yet begins a little later.
      const first = Math.min(media.moment ?? length * 0.2, length)
      await goTo(el, first)
      if (gone.current) return
      setAt(first)
      setOpen({ src, length, shape: el.videoWidth / el.videoHeight })
      setState('ready')
    } catch {
      if (gone.current) return
      shutFilm(el)
      setOpen(undefined)
      setProblem(src.startsWith('blob:') ? 'unfit' : 'lost')
      setState('device')
    }
  }
  useEffect(() => {
    let left = false
    void wayTo(media).then((src) => {
      if (left) return
      if (src) void load(src)
      else setState('device')
    })
    return () => {
      left = true
      if (film.current) shutFilm(film.current)
      if (own.current) URL.revokeObjectURL(own.current)
    }
  }, [])
  useEffect(() => {
    if (state === 'ready') line.current?.focus({ preventScroll: true })
  }, [state])

  // When the picture on the screen is from. A browser that can't tell shows the one before `currentTime`.
  const shown = useRef<number>(undefined)
  useEffect(() => {
    const el = film.current!
    if (!('requestVideoFrameCallback' in el)) return
    let ask = 0
    const next = () => {
      ask = el.requestVideoFrameCallback((_, { mediaTime }) => {
        shown.current = mediaTime * 1000
        next()
      })
    }
    next()
    return () => el.cancelVideoFrameCallback(ask)
  }, [])

  // A finger is faster than a video. So it only goes to the last place that was asked for.
  const wanted = useRef<number>(undefined)
  const going = useRef<Promise<void>>(undefined)
  const move = (moment: number) => {
    const to = clamp(moment, 0, open!.length)
    setAt(to)
    wanted.current = to
    going.current ??= (async () => {
      while (wanted.current !== undefined && !gone.current) {
        const next = wanted.current
        wanted.current = undefined
        await goTo(film.current!, next).catch(() => {})
      }
      going.current = undefined
    })()
  }

  const use = async () => {
    setKeeping(true)
    await going.current
    // The browser says which picture it is a moment after it shows it.
    await new Promise((done) => setTimeout(done, 80))
    const el = film.current
    if (!el || gone.current) return
    const now = el.currentTime * 1000
    const moment = Math.round(shown.current !== undefined && Math.abs(shown.current - now) < 500 ? shown.current : now)
    try {
      hangPrint({ ...media, moment }, await printOf(el))
    } catch {
      // Then the picture shows once the site is built.
    }
    onChoose(moment)
    leave()
  }

  const shape = open?.shape ?? shapeOf(media) ?? 1.78
  const known = shapeOf(media)
  const strange = !!own.current && !!open && !!known && Math.abs(Math.log(open.shape / known)) > 0.04
  return (
    <dialog
      ref={dialog}
      className="post choosing"
      aria-label={m.title}
      onCancel={(e) => {
        e.preventDefault()
        leave()
      }}
    >
      <div className="veil" onClick={leave} />
      <div className="leaf" style={{ '--shape': shape } as CSSProperties} data-state={state}>
        <button type="button" className="orb shut" aria-label={m.shut} onClick={leave}>
          <Sign of="shut" />
        </button>
        <div className="inside">
          <h2>{m.title}</h2>
          <div className="screen">
            <MediaImage media={media} alt="" fallback={null} draggable={false} />
            <video ref={film} className={open ? 'on' : ''} muted playsInline tabIndex={-1} aria-hidden="true" />
            <p className={state === 'opening' ? 'asking on' : 'asking'} role="status">
              {state === 'opening' && m.opening}
            </p>
          </div>
          {state === 'device' ? (
            <div className="from-here">
              <p className={problem ? 'help wrong' : 'help'} role={problem && 'alert'}>
                {problem ? `${m[problem]} ${problem === 'lost' ? m.device : ''}` : m.device}
              </p>
            </div>
          ) : (
            <div className={open ? 'reel-line' : 'reel-line waits'} style={{ '--at': open ? at / open.length : 0 } as CSSProperties}>
              {open && <Strip key={open.src} {...open} />}
              <input
                ref={line}
                type="range"
                min={0}
                max={open?.length ?? 1}
                step={STEP}
                value={at}
                disabled={!open}
                aria-label={m.slide}
                aria-valuetext={clock(at)}
                onChange={(e) => move(e.target.valueAsNumber)}
              />
              <i className="finder" aria-hidden="true" />
            </div>
          )}
          <div className="acts">
            {state !== 'device' && (
              <>
                <div className="steps">
                  <button type="button" className="orb" disabled={!open} aria-label={m.back} onClick={() => move(at - STEP)}>
                    <Sign of="back" />
                  </button>
                  <span className="time">{open ? clock(at) : ''}</span>
                  <button type="button" className="orb" disabled={!open} aria-label={m.on} onClick={() => move(at + STEP)}>
                    <Sign of="on" />
                  </button>
                </div>
                <button type="button" className="pill" disabled={!open || keeping} onClick={() => void use()}>
                  {m.use}
                </button>
              </>
            )}
            {state === 'device' && (
              <label className="pill pick">
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (!file) return
                    if (own.current) URL.revokeObjectURL(own.current)
                    own.current = URL.createObjectURL(file)
                    void load(own.current)
                  }}
                />
                {m.open}
              </label>
            )}
            {media.moment !== undefined && (
              <button
                type="button"
                className="word"
                onClick={() => {
                  onChoose(undefined)
                  leave()
                }}
              >
                {m.auto}
              </button>
            )}
          </div>
          <p className={strange ? 'help' : 'quiet'}>{strange ? m.strange : first ? m.onWall : m.inside}</p>
        </div>
      </div>
    </dialog>
  )
}
