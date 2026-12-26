import { useRef, useState } from 'react'
import { useLanguage } from '~/i18n'
import { Sign } from './icons'
import { known, OfferField, same, tidy } from './offer-field'

const MOST = 20
const LONGEST = 60

/** Names of things, one by one: a camera, an app. */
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
  const list = useRef<HTMLUListElement>(null)
  const [text, setText] = useState('')

  const add = (names: string[]) => {
    const next = [...value]
    for (const raw of names) {
      const name = known(tidy(raw).slice(0, LONGEST), common)
      if (name && next.length < MOST && !next.some((v) => same(v, name))) next.push(name)
    }
    setText('')
    if (next.length !== value.length) onChange(next)
  }
  const write = (next: string) => {
    const parts = next.split(',')
    if (parts.length < 2) return setText(next)
    add(parts.slice(0, -1))
    setText(parts.at(-1)!.trimStart())
  }
  const drop = (name: string) => {
    list.current?.closest('.kit')?.querySelector('input')?.focus()
    onChange(value.filter((v) => v !== name))
  }

  return (
    <OfferField
      label={label}
      hint={hint}
      text={text}
      common={common}
      taken={value}
      max={LONGEST}
      full={value.length >= MOST}
      onText={write}
      onTake={(name) => add([name])}
      onBack={() => value.length && onChange(value.slice(0, -1))}
    >
      {value.length > 0 && (
        <ul className="picked" aria-label={label} ref={list}>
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
    </OfferField>
  )
}
