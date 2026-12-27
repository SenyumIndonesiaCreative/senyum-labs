import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { calm } from '~/garis/stage'
import { Sign } from './icons'

export interface Choice {
  value: string
  label: ReactNode
}

/**
 * Puts a drop of ink behind a choice. Its leading edge leaves first and its
 * tail catches up. Returns where the choice is in the row, which stays right
 * while the choice itself is still arriving or pressed.
 */
function put(root: HTMLElement, drop: HTMLElement, to: HTMLElement, jump: boolean) {
  const label = to.parentElement!
  const x = label.offsetLeft + to.offsetLeft
  const width = to.offsetWidth
  if (jump) drop.style.transition = 'none'
  drop.classList.toggle('back', x < parseFloat(drop.style.left || '0'))
  Object.assign(drop.style, {
    left: `${x}px`,
    right: `${root.clientWidth - x - width}px`,
    top: `${label.offsetTop + to.offsetTop}px`,
    height: `${to.offsetHeight}px`,
  })
  if (jump) {
    void drop.offsetWidth
    drop.style.transition = ''
  }
  return { x, width }
}

/** Marks on which side the row continues, so only that side fades out. */
function markEdges(row: HTMLElement) {
  const more = row.scrollWidth - row.clientWidth
  row.classList.toggle('scrolls', more > 1)
  row.classList.toggle('more-before', row.scrollLeft > 4)
  row.classList.toggle('more-after', more - row.scrollLeft > 4)
}

/**
 * A row of choices. A dark drop marks the chosen one, and a lighter one follows the pointer.
 * With `arrows`, a row that is too long for its place says so: an arrow stands where it goes on.
 */
export function Chips({
  name,
  label,
  choices,
  value,
  onChange,
  arrows,
}: {
  name: string
  label: string
  choices: Choice[]
  value: string
  onChange: (value: string) => void
  arrows?: boolean
}) {
  const root = useRef<HTMLDivElement>(null)
  const drop = useRef<HTMLElement>(null)
  const ghost = useRef<HTMLElement>(null)
  const placed = useRef(false)

  const glide = useCallback((jump: boolean) => {
    const row = root.current
    const to = row?.querySelector<HTMLElement>('input:checked + span')
    if (!row || !drop.current || !to) return
    const { x, width } = put(row, drop.current, to, jump)
    // On a narrow screen the row scrolls, so the chosen one comes to the middle.
    if (!jump && row.scrollWidth > row.clientWidth + 1) {
      row.scrollTo({ left: x - (row.clientWidth - width) / 2, behavior: calm.matches ? 'auto' : 'smooth' })
    }
  }, [])

  // Runs on every render, because a new language changes the widths too.
  const before = useRef(value)
  useLayoutEffect(() => {
    markEdges(root.current!)
    glide(!placed.current || before.current === value)
    placed.current = true
    before.current = value
  })
  useEffect(() => {
    const row = root.current!
    const edges = () => markEdges(row)
    const settle = () => {
      glide(true)
      edges()
    }
    row.addEventListener('scroll', edges, { passive: true })
    // The row also changes width when something beside it does.
    const width = new ResizeObserver(settle)
    width.observe(row)
    void document.fonts?.ready.then(settle)
    return () => {
      row.removeEventListener('scroll', edges)
      width.disconnect()
    }
  }, [glide])

  const follow = (e: PointerEvent) => {
    const to = (e.target as Element).closest('label')?.querySelector('span')
    if (e.pointerType !== 'mouse' || !to) return
    const drop = ghost.current!
    put(root.current!, drop, to, !drop.classList.contains('on'))
    drop.classList.add('on')
  }
  const go = (way: 1 | -1) =>
    root.current!.scrollBy({ left: way * root.current!.clientWidth * 0.6, behavior: calm.matches ? 'auto' : 'smooth' })
  const row = (
    <div
      className="chips"
      role="radiogroup"
      aria-label={label}
      ref={root}
      onPointerOver={follow}
      onPointerLeave={() => ghost.current!.classList.remove('on')}
    >
      <i className="glide ghost" aria-hidden="true" ref={ghost} />
      <i className="glide" aria-hidden="true" ref={drop} />
      {choices.map((c, i) => (
        <label key={c.value} style={{ '--n': i } as CSSProperties}>
          <input
            type="radio"
            name={name}
            value={c.value}
            checked={c.value === value}
            onChange={() => onChange(c.value)}
          />
          <span>{c.label}</span>
        </label>
      ))}
    </div>
  )
  // The arrows are for a finger or a mouse. The arrow keys already walk through the choices.
  if (!arrows) return row
  return (
    <div className="along">
      {row}
      <button type="button" className="onward before" aria-hidden="true" tabIndex={-1} onClick={() => go(-1)}>
        <Sign of="back" />
      </button>
      <button type="button" className="onward" aria-hidden="true" tabIndex={-1} onClick={() => go(1)}>
        <Sign of="on" />
      </button>
    </div>
  )
}
