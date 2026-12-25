import { useEffect, useLayoutEffect, useRef } from 'react'
import { SmileMark } from '~/brand/logo'
import { mouth, rim } from '~/garis/smile'
import { calm } from '~/garis/stage'
import { EASE } from '~/lib/motion'
import { Count } from './roll'

/** How far the mouth bends: at rest, when someone comes near, and once the Smile is given. */
const REST = 0.42
const NEAR = 0.66
const FULL = 1

interface Props {
  label: string
  /** Puts the number into words, for those who listen to the page. */
  says: (count: number) => string
  /** Not known yet, or none: then there is only the smile. */
  count?: number
  given: boolean
  onGive: () => void
}

/**
 * The smile on this button is alive. It rests in a small smile, warms up when
 * someone comes near, and when it is given, the line pulls tight and springs
 * into the full Senyum smile.
 */
export function SmileButton({ label, says, count, given, onGive }: Props) {
  const button = useRef<HTMLButtonElement>(null)
  const face = useRef<{ aim(given: boolean): void; cheer(): void }>(undefined)

  useLayoutEffect(() => {
    const el = button.current!
    const svg = el.querySelector('svg')!
    const lips = svg.querySelector('.mouth')!
    const eyes = [...svg.querySelectorAll('.eye')]
    const quit = new AbortController()
    const on = { signal: quit.signal }
    let full = given
    let near = false
    let bend = full ? FULL : REST
    let speed = 0
    let frame = 0
    let last = 0
    const goal = () => (full ? FULL : near ? NEAR : REST)
    const put = () => lips.setAttribute('d', mouth(bend))
    const move = (now: number) => {
      for (let dt = Math.min(0.05, (now - last) / 1000); dt > 0; dt -= 0.004) {
        speed += ((goal() - bend) * 190 - speed * 13) * 0.004
        bend += speed * 0.004
      }
      last = now
      if (Math.abs(goal() - bend) + Math.abs(speed) < 0.002) {
        bend = goal()
        speed = frame = 0
      } else frame = requestAnimationFrame(move)
      put()
    }
    const go = () => {
      if (calm.matches) {
        bend = goal()
        return put()
      }
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(move)
    }
    const blink = (delay = 0) => {
      if (calm.matches) return
      const lids = [{ transform: 'scaleY(1)' }, { transform: 'scaleY(.08)' }, { transform: 'scaleY(1)' }]
      eyes.forEach((eye) => eye.animate(lids, { duration: 260, delay, easing: 'ease-in-out' }))
    }
    const approach = (is: boolean) => {
      near = is
      go()
    }
    el.addEventListener(
      'pointerenter',
      (e) => {
        if (e.pointerType !== 'mouse') return
        blink()
        approach(true)
      },
      on,
    )
    el.addEventListener('pointerleave', () => approach(false), on)
    el.addEventListener('focus', () => approach(el.matches(':focus-visible')), on)
    el.addEventListener('blur', () => approach(false), on)

    face.current = {
      aim(is) {
        if (full === is) return
        full = is
        go()
      },
      cheer() {
        if (calm.matches) return
        speed = -9 // pulled tight first, then let go
        eyes.forEach((eye, i) =>
          eye.animate(
            [
              { translate: '0 0' },
              { translate: '0 14px', offset: 0.18 },
              { translate: '0 -26px', offset: 0.45 },
              { translate: '0 5px', offset: 0.72 },
              { translate: '0 0' },
            ],
            { duration: 760, delay: i * 55, easing: 'ease-in-out' },
          ),
        )
        blink(820)
        // It sends out a few lines of its own.
        for (let k = 0; k < 3; k++) {
          const line = document.createElementNS('http://www.w3.org/2000/svg', 'path')
          line.setAttribute('d', rim)
          line.setAttribute('class', 'echo')
          svg.prepend(line)
          const spread = line.animate(
            [
              { opacity: 0.8, transform: 'scale(1)' },
              { opacity: 0, transform: `scale(${1.6 + k * 0.4})` },
            ],
            { duration: 1000, delay: 210 + k * 110, easing: EASE, fill: 'both' },
          )
          const gone = () => line.remove()
          spread.finished.then(gone, gone)
        }
      },
    }
    put()
    return () => {
      quit.abort()
      cancelAnimationFrame(frame)
    }
  }, [])
  useEffect(() => face.current!.aim(given), [given])
  // The last number stays while its place closes.
  const shown = useRef(1)
  if (count) shown.current = count

  return (
    <button
      type="button"
      className="give"
      ref={button}
      aria-label={count ? `${label}, ${says(count)}` : label}
      aria-pressed={given}
      onClick={() => {
        if (!given) face.current!.cheer()
        onGive()
      }}
    >
      <SmileMark />
      <span className={count ? 'sum in' : 'sum'}>
        <span>
          <Count value={shown.current} />
        </span>
      </span>
    </button>
  )
}
