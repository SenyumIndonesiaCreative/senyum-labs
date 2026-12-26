import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { useWave } from './wave'

/** One thing, also when someone writes it in small letters. */
export const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
export const tidy = (name: string) => name.trim().replace(/\s+/g, ' ')
/** Written the way most people here write it. */
export const known = (name: string, common: readonly string[]) => common.find((c) => same(c, name)) ?? name

/**
 * A line to write a name on. Names that people here used before are offered
 * while someone writes, and anything else can be written too.
 */
export function OfferField({
  label,
  hint,
  text,
  common,
  taken,
  max,
  full,
  once,
  onText,
  onTake,
  onBack,
  children,
}: {
  label: string
  hint: string
  text: string
  /** What to offer, the most used first. */
  common: readonly string[]
  /** What was chosen already, so it isn't offered again. */
  taken: readonly string[]
  max: number
  /** Nothing more fits. */
  full?: boolean
  /** One name is enough, so the list closes after it. */
  once?: boolean
  onText: (text: string) => void
  onTake: (name: string) => void
  /** Backspace, with nothing left to erase. */
  onBack?: () => void
  /** What was chosen, below the line. */
  children?: ReactNode
}) {
  const m = useLanguage().t.work.kit
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const line = useRef<SVGPathElement>(null)
  const pluck = useWave(root, line)
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(-1)

  const typed = tidy(text)
  const starts = (name: string) => Number(name.toLowerCase().startsWith(typed.toLowerCase()))
  const offers = common
    .filter((c) => !taken.some((v) => same(v, c)) && c.toLowerCase().includes(typed.toLowerCase()))
    // What starts with these letters comes before what only holds them.
    .sort((a, b) => starts(b) - starts(a))
    .slice(0, 6)
  const isNew = !!typed && ![...common, ...taken].some((c) => same(c, typed))
  const choices = [...offers.map((name) => ({ name, own: false })), ...(isNew ? [{ name: typed, own: true }] : [])]
  const shown = open && choices.length > 0 && !full

  const take = (name: string) => {
    setAt(-1)
    if (once) setOpen(false)
    pluck.current()
    onTake(name)
  }
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      const chosen = shown ? choices[at] : undefined
      if (chosen) take(chosen.name)
      else if (typed) take(typed)
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && choices.length) {
      e.preventDefault()
      setOpen(true)
      const by = e.key === 'ArrowDown' ? 1 : -1
      setAt((n) => (n + by + choices.length + (n < 0 && by < 0 ? 1 : 0)) % choices.length)
    } else if (e.key === 'Escape' && shown) {
      e.preventDefault()
      setOpen(false)
    } else if (e.key === 'Backspace' && !text) {
      onBack?.()
    }
  }

  return (
    <div className="field kit up" ref={arrive}>
      <div className="write" ref={root}>
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={shown}
          aria-controls={`${id}l`}
          aria-autocomplete="list"
          aria-activedescendant={shown && at >= 0 ? `${id}${at}` : undefined}
          aria-describedby={`${id}h`}
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="done"
          spellCheck={false}
          placeholder=" "
          maxLength={max}
          value={text}
          onChange={(e) => {
            pluck.current()
            setOpen(true)
            setAt(-1)
            onText(e.target.value)
          }}
          onKeyDown={keys}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={() => {
            setOpen(false)
            // Whoever forgets to press Enter still meant it.
            if (typed) take(typed)
          }}
        />
        <label htmlFor={id}>{label}</label>
        <svg className="wave" aria-hidden="true">
          <path ref={line} />
        </svg>
        <ul className={shown ? 'offers on' : 'offers'} id={`${id}l`} role="listbox" aria-label={label}>
          {choices.map((c, i) => (
            <li
              key={c.own ? '+' : c.name}
              id={`${id}${i}`}
              role="option"
              aria-selected={i === at}
              onPointerMove={() => setAt(i)}
              // The field keeps the focus, so the keyboard of a phone stays where it is.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => take(c.name)}
            >
              {c.own ? m.add(c.name) : c.name}
            </li>
          ))}
        </ul>
      </div>
      <p className="help" id={`${id}h`}>
        <span>{hint}</span>
      </p>
      {children}
    </div>
  )
}
