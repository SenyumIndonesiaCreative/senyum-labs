import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { Sign } from './icons'
import { useWave } from './wave'

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
const MOST = 20

/**
 * Names of things, one by one: a camera, an app. Whatever people here use most
 * is offered while they write, and anything else can be written too.
 */
export function KitField({
  label,
  hint,
  value,
  common,
  onChange,
}: {
  label: string
  hint: string
  value: string[]
  /** What to offer, the most used first. */
  common: readonly string[]
  onChange: (value: string[]) => void
}) {
  const m = useLanguage().t.work.kit
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const line = useRef<SVGPathElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const pluck = useWave(root, line)
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(-1)

  const typed = text.trim().replace(/\s+/g, ' ')
  const offers = common
    .filter((c) => !value.some((v) => same(v, c)) && c.toLowerCase().includes(typed.toLowerCase()))
    // What starts with these letters comes before what only holds them.
    .sort((a, b) => Number(b.toLowerCase().startsWith(typed.toLowerCase())) - Number(a.toLowerCase().startsWith(typed.toLowerCase())))
    .slice(0, 6)
  const isNew = !!typed && !common.some((c) => same(c, typed)) && !value.some((v) => same(v, typed))
  const choices = [...offers.map((name) => ({ name, own: false })), ...(isNew ? [{ name: typed, own: true }] : [])]
  const shown = open && choices.length > 0 && value.length < MOST

  const add = (names: string[]) => {
    const next = [...value]
    for (const raw of names) {
      const name = raw.trim().replace(/\s+/g, ' ').slice(0, 60)
      // Written the way most people here write it.
      const known = common.find((c) => same(c, name)) ?? name
      if (known && next.length < MOST && !next.some((v) => same(v, known))) next.push(known)
    }
    setText('')
    setAt(-1)
    pluck.current()
    if (next.length !== value.length) onChange(next)
  }
  const drop = (name: string) => {
    onChange(value.filter((v) => v !== name))
    input.current?.focus()
  }
  const write = (next: string) => {
    pluck.current()
    setOpen(true)
    setAt(-1)
    const parts = next.split(',')
    if (parts.length < 2) return setText(next)
    add(parts.slice(0, -1))
    setText(parts.at(-1)!.trimStart())
  }
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      const chosen = shown ? choices[at] : undefined
      if (chosen) add([chosen.name])
      else if (typed) add([typed])
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && choices.length) {
      e.preventDefault()
      setOpen(true)
      const by = e.key === 'ArrowDown' ? 1 : -1
      setAt((n) => (n + by + choices.length + (n < 0 && by < 0 ? 1 : 0)) % choices.length)
    } else if (e.key === 'Escape' && shown) {
      e.preventDefault()
      setOpen(false)
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <div className="field kit up" ref={arrive}>
      <div className="write" ref={root}>
        <input
          ref={input}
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
          maxLength={60}
          value={text}
          onChange={(e) => write(e.target.value)}
          onKeyDown={keys}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={() => {
            setOpen(false)
            // Whoever forgets to press Enter still meant it.
            if (typed) add([typed])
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
              onClick={() => add([c.name])}
            >
              {c.own ? m.add(c.name) : c.name}
            </li>
          ))}
        </ul>
      </div>
      <p className="help" id={`${id}h`}>
        <span>{hint}</span>
      </p>
      {value.length > 0 && (
        <ul className="picked" aria-label={label}>
          {value.map((name) => (
            <li key={name}>
              <button type="button" aria-label={m.remove(name)} onClick={() => drop(name)}>
                {name}
                <Sign of="shut" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
