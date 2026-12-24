import type { ReactNode } from 'react'
import { arrive } from '~/lib/arrive'

/** A row in which more than one thing can be chosen. Looks like the filters on the people page. */
export function Choices({
  label,
  hint,
  choices,
  value,
  onChange,
}: {
  label: string
  hint?: string
  choices: { value: string; label: ReactNode }[]
  value: string[]
  onChange: (value: string[]) => void
}) {
  return (
    <fieldset className="many up" ref={arrive}>
      <legend>{label}</legend>
      <div>
        {choices.map((c) => (
          <label key={c.value}>
            <input
              type="checkbox"
              checked={value.includes(c.value)}
              onChange={(e) =>
                onChange(e.target.checked ? [...value, c.value] : value.filter((v) => v !== c.value))
              }
            />
            <span>{c.label}</span>
          </label>
        ))}
      </div>
      {hint && <p className="help">{hint}</p>}
    </fieldset>
  )
}
