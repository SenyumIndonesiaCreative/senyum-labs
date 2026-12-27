import { useEffect, useLayoutEffect, useRef } from 'react'
import { SmileMark } from '~/brand/logo'
import { lively } from './lively'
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
    const quit = new AbortController()
    const on = { signal: quit.signal }
    let full = given
    let near = false
    const goal = () => (full ? FULL : near ? NEAR : REST)
    const smile = lively(el.querySelector('svg')!, goal())
    const approach = (is: boolean) => {
      near = is
      smile.aim(goal())
    }
    el.addEventListener(
      'pointerenter',
      (e) => {
        if (e.pointerType !== 'mouse') return
        smile.blink()
        approach(true)
      },
      on,
    )
    el.addEventListener('pointerleave', () => approach(false), on)
    el.addEventListener('focus', () => approach(el.matches(':focus-visible')), on)
    el.addEventListener('blur', () => approach(false), on)

    face.current = {
      aim(is) {
        full = is
        smile.aim(goal())
      },
      cheer: smile.cheer,
    }
    return () => {
      quit.abort()
      smile.stop()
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
