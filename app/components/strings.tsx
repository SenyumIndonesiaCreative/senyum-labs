import { useEffect, useRef, useState } from 'react'
import { calm, clamp } from '~/garis/stage'
import { useLanguage } from '~/i18n'

const NOTES = [220, 261.6, 329.6, 392] // a small, friendly chord
const REST = 45 // the middle of the string's box

interface Rope {
  el: SVGSVGElement
  path: SVGPathElement
  y: number
  speed: number
  x: number
  held: boolean
  side: number
}

/** The house rules hang on four strings. They bend under the pointer and ring when let go. */
export function Strings() {
  const { t } = useLanguage()
  const m = t.lines
  const root = useRef<HTMLElement>(null)
  const [sound, setSound] = useState(false)
  const ear = useRef<AudioContext | null>(null)
  const loud = useRef(sound)
  loud.current = sound
  const strum = useRef(() => {})

  useEffect(() => {
    const ring = (n: number, force: number) => {
      const a = ear.current
      if (!loud.current || !a) return
      const now = a.currentTime
      const out = a.createGain()
      out.gain.setValueAtTime(0.0001, now)
      out.gain.exponentialRampToValueAtTime(0.05 + 0.16 * force, now + 0.006)
      out.gain.exponentialRampToValueAtTime(0.0001, now + 2.4)
      out.connect(a.destination)
      for (const [times, volume] of [
        [1, 1],
        [2.01, 0.35],
        [3.02, 0.14],
      ] as const) {
        const tone = a.createOscillator()
        const level = a.createGain()
        tone.frequency.value = NOTES[n]! * times
        level.gain.value = volume
        tone.connect(level).connect(out)
        tone.start(now)
        tone.stop(now + 2.5)
      }
    }

    const ropes = [...root.current!.querySelectorAll<SVGSVGElement>('.string')].map((el): Rope => ({
      el,
      path: el.querySelector('path')!,
      y: 0,
      speed: 0,
      x: 0.5,
      held: false,
      side: 0,
    }))
    const put = (r: Rope) => {
      const w = r.el.clientWidth || 1
      const x = r.x * w
      const y = REST + r.y
      r.path.setAttribute(
        'd',
        `M-4 ${REST}C${x * 0.6} ${REST} ${x - w * 0.035} ${y} ${x} ${y}S${x + (w - x) * 0.4} ${REST} ${w + 4} ${REST}`,
      )
    }
    let frame = 0
    let last = 0
    let owed = 0
    const swing = (r: Rope) => {
      r.speed = (r.speed - r.y * 0.34) * 0.955
      r.y += r.speed
      if (Math.abs(r.y) + Math.abs(r.speed) < 0.15) {
        r.y = r.speed = 0
        r.el.classList.remove('hot')
      }
    }
    const move = (now: number) => {
      // The spring moves in steps of 1/60 second, so it feels the same on every screen.
      owed = Math.min(owed + now - last, 100)
      last = now
      for (; owed >= 1000 / 60; owed -= 1000 / 60) ropes.forEach((r) => !r.held && swing(r))
      ropes.forEach(put)
      frame = ropes.some((r) => !r.held && (r.y || r.speed)) ? requestAnimationFrame(move) : 0
    }
    const go = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(move)
    }
    const free = (r: Rope) => {
      if (!r.held) return
      r.held = false
      ring(ropes.indexOf(r), clamp(Math.abs(r.y) / 40))
      if (calm.matches) {
        r.y = 0
        r.el.classList.remove('hot')
      }
      go()
    }
    const catchAt = (r: Rope, x: number, y: number) => {
      r.x = clamp(x, 0.04, 0.96)
      r.y = y
      r.speed = 0
      r.held = true
      r.el.classList.add('hot')
    }

    for (const r of ropes) {
      put(r)
      r.el.onpointermove = (e) => {
        const box = r.el.getBoundingClientRect()
        const y = e.clientY - box.top - REST
        const side = Math.sign(y)
        const crossed = r.side !== 0 && side !== r.side
        r.side = side || r.side
        if (!r.held && !crossed) return
        catchAt(r, (e.clientX - box.left) / box.width, y)
        if (Math.abs(y) > 34) {
          free(r)
          r.side = 0
        }
        go()
      }
      r.el.onpointerleave = () => {
        free(r)
        r.side = 0
      }
      r.el.onpointerdown = (e) => {
        const box = r.el.getBoundingClientRect()
        catchAt(r, (e.clientX - box.left) / box.width, 26)
        free(r)
      }
    }
    const timers: ReturnType<typeof setTimeout>[] = []
    strum.current = () =>
      ropes.forEach((r, i) =>
        timers.push(
          setTimeout(() => {
            catchAt(r, 0.3 + i * 0.13, 22)
            free(r)
          }, i * 130),
        ),
      )
    const wide = () => ropes.forEach(put)
    addEventListener('resize', wide)
    return () => {
      cancelAnimationFrame(frame)
      timers.forEach(clearTimeout)
      removeEventListener('resize', wide)
      void ear.current?.close()
      ear.current = null
    }
  }, [])

  const toggle = () => {
    try {
      ear.current ??= new AudioContext()
      void ear.current.resume()
      loud.current = !sound
      setSound(!sound)
    } catch {
      setSound(false)
    }
    strum.current()
  }

  return (
    <section className="rules" id="lines" ref={root} aria-labelledby="lines-title">
      <div className="top">
        <div>
          <h2 id="lines-title">{m.title}</h2>
          <p>{m.body}</p>
        </div>
        <button type="button" className="pill line" onClick={toggle}>
          {sound ? m.soundOff : m.soundOn}
        </button>
      </div>
      {m.rules.map((rule, i) => (
        <div key={i}>
          <svg className="string" aria-hidden="true">
            <path d="M-4 45H4000" />
          </svg>
          <div className="rule">
            <h3>{rule.title}</h3>
            <p>{rule.body}</p>
          </div>
        </div>
      ))}
    </section>
  )
}
