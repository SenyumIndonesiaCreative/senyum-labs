import { useEffect, useId, useRef } from 'react'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { Sign } from './icons'
import { useWave } from './wave'

/** A search field that is only a line: slack at rest, livelier when used, plucked by every letter. */
export function SearchLine({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useLanguage()
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const line = useRef<SVGPathElement>(null)
  const pluck = useWave(root, line)
  useEffect(() => arrive(root.current), [])

  const change = (text: string) => {
    pluck.current()
    onChange(text)
  }
  return (
    <div className="find up" ref={root}>
      <input
        id={id}
        ref={input}
        type="text"
        enterKeyHint="search"
        placeholder=" "
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
      <label htmlFor={id}>{t.people.search}</label>
      <button
        type="button"
        className="wipe orb"
        aria-label={t.people.clear}
        onClick={() => {
          change('')
          input.current?.focus()
        }}
      >
        <Sign of="shut" />
      </button>
      <svg className="wave" aria-hidden="true">
        <path ref={line} />
      </svg>
    </div>
  )
}
