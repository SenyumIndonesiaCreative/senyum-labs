import { useId, useLayoutEffect, useRef } from 'react'
import type { Lang } from '~/data/types'
import { arrive } from '~/lib/arrive'
import { useWave } from './wave'

interface Props {
  label: string
  value: string
  onChange: (value: string) => void
  /** When someone is done writing here. */
  onLeave?: () => void
  /** Stays under the field. */
  hint?: string
  /** Takes the place of the hint when something has to change. */
  problem?: string
  /** Grows with the text. */
  long?: boolean
  max?: number
  /** Says how many letters are left, near the end. */
  left?: (n: number) => string
  lang?: Lang
  /** For things that aren't words, such as an address or a number. */
  plain?: boolean
  numeric?: boolean
  autoComplete?: string
}

/** A field that is only a line, like the search on the people page. Every letter plucks it. */
export function LineField({
  label,
  value,
  onChange,
  onLeave,
  hint,
  problem,
  long,
  max,
  left,
  lang,
  plain,
  numeric,
  autoComplete = 'off',
}: Props) {
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLTextAreaElement>(null)
  const line = useRef<SVGPathElement>(null)
  const pluck = useWave(root, line)

  useLayoutEffect(() => {
    const el = text.current
    if (!el) return
    const fit = () => {
      el.style.height = '0'
      el.style.height = `${el.scrollHeight}px`
    }
    fit()
    const width = new ResizeObserver(([e]) => {
      if (e && e.contentRect.width !== wide) {
        wide = e.contentRect.width
        fit()
      }
    })
    let wide = el.clientWidth
    width.observe(el)
    return () => width.disconnect()
  }, [value])

  const room = max === undefined ? Infinity : max - value.length
  const shared = {
    id,
    value,
    lang,
    autoComplete,
    placeholder: ' ',
    maxLength: max,
    spellCheck: !plain,
    autoCapitalize: plain ? 'none' : undefined,
    onBlur: onLeave,
    'aria-describedby': `${id}h`,
    'aria-invalid': problem ? true : undefined,
  }
  const change = (next: string) => {
    pluck.current()
    onChange(next)
  }
  return (
    <div className="field up" ref={arrive}>
      <div className="write" ref={root}>
        {long ? (
          // It wraps, but a bio is one line of thought, so it has no line breaks of its own.
          <textarea {...shared} ref={text} rows={1} onChange={(e) => change(e.target.value.replace(/\s*\n\s*/g, ' '))} />
        ) : (
          <input
            {...shared}
            type="text"
            inputMode={numeric ? 'numeric' : undefined}
            onChange={(e) => change(e.target.value)}
          />
        )}
        <label htmlFor={id}>{label}</label>
        <svg className="wave" aria-hidden="true">
          <path ref={line} />
        </svg>
      </div>
      <p className={problem ? 'help wrong' : 'help'} id={`${id}h`} aria-live="polite">
        <span key={problem ?? hint}>{problem ?? hint}</span>
        {left && room <= 40 && <span className="spare">{left(room)}</span>}
      </p>
    </div>
  )
}
