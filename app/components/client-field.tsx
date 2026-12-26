import { useState } from 'react'
import { known, OfferField } from './offer-field'

/** Who it was made for. A post has one client, so the name stays on the line. */
export function ClientField({
  label,
  hint,
  value,
  common,
  onChange,
}: {
  label: string
  hint: string
  value: string
  /** What to offer, the most used first. */
  common: readonly string[]
  onChange: (value: string) => void
}) {
  // What was chosen last, or was there before. It isn't offered while it stands there.
  const [chosen, setChosen] = useState(value)
  const rests = !!value && value === chosen
  return (
    <OfferField
      label={label}
      hint={hint}
      text={value}
      common={common}
      taken={rests ? [value] : []}
      max={80}
      once
      onText={onChange}
      onTake={(name) => {
        // Only looking at the field changes nothing.
        if (rests && name === value) return
        const next = known(name, common)
        setChosen(next)
        if (next !== value) onChange(next)
      }}
    />
  )
}
