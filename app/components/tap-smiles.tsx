import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { SmileMark } from '~/brand/logo'
import type { Post } from '~/data/types'
import { calm, clamp } from '~/garis/stage'
import { giveSmile } from '~/house/smiles'
import { onDoubleTap } from '~/lib/double-tap'
import { lively } from './lively'

/** Half the width of the smile, and a little air. The same smile as `.grin` in garis.css. */
const ROOM = 72

interface Spot {
  id: number
  x: number
  y: number
}

/** One smile. It is pulled tight, springs open, sends out its lines, and floats off. */
function Grin({ x, y, onGone }: Spot & { onGone: () => void }) {
  const place = useRef<HTMLDivElement>(null)
  const gone = useRef(onGone)
  gone.current = onGone
  useLayoutEffect(() => {
    const el = place.current!
    const smile = lively(el.querySelector('svg')!, calm.matches ? 1 : 0.42)
    if (!calm.matches) {
      smile.cheer()
      smile.aim(1)
    }
    const life = el.animate(
      calm.matches
        ? [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }]
        : [
            { opacity: 0, transform: 'scale(.3) rotate(-14deg)', easing: 'cubic-bezier(.34,1.4,.5,1)' },
            { opacity: 1, transform: 'none', offset: 0.32 },
            { opacity: 1, transform: 'none', offset: 0.68, easing: 'cubic-bezier(.5,0,.75,0)' },
            { opacity: 0, transform: 'translateY(-64px) scale(.86) rotate(5deg)' },
          ],
      { duration: 1450, fill: 'both' },
    )
    life.finished.then(
      () => gone.current(),
      () => {},
    )
    return () => {
      life.cancel()
      smile.stop()
    }
  }, [])
  return (
    <div className="grin" ref={place} style={{ left: x, top: y }}>
      <SmileMark />
    </div>
  )
}

/**
 * Two taps on the open picture give a Smile too, and one springs up right there.
 * They never take it back: that is what the button is for. The button also does
 * the same for whoever uses a keyboard or listens to the page.
 */
export function TapSmiles({ post, pic, ready }: { post: Post; pic: RefObject<HTMLElement | null>; ready: boolean }) {
  const [spots, setSpots] = useState<Spot[]>([])
  const count = useRef(0)
  useEffect(() => {
    if (!ready) return
    const el = pic.current!
    return onDoubleTap(el, (x, y) => {
      const shot = el.querySelector('.shot.here')!.getBoundingClientRect()
      // Beside the picture is only paper.
      if (x < shot.left || x > shot.right || y < shot.top || y > shot.bottom || !giveSmile(post)) return
      const room = el.getBoundingClientRect()
      const id = ++count.current
      const at = (p: number, long: number) => (long > ROOM * 2 ? clamp(p, ROOM, long - ROOM) : long / 2)
      setSpots((all) => [...all, { id, x: at(x - room.left, room.width), y: at(y - room.top, room.height) }])
    })
  }, [post, ready])
  return (
    <div className="grins" aria-hidden="true">
      {spots.map((spot) => (
        <Grin key={spot.id} {...spot} onGone={() => setSpots((all) => all.filter((it) => it.id !== spot.id))} />
      ))}
    </div>
  )
}
