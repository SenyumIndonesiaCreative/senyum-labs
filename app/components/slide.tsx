import type { CSSProperties } from 'react'

/** A line with a bead on it. `value` runs from -1 to 1, and 0 is where it started. */
export function Slide({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (value: number) => void
}) {
  return (
    <label className="slide" style={{ '--at': (value + 1) / 2 } as CSSProperties}>
      <span>{label}</span>
      <input
        type="range"
        min={-1}
        max={1}
        step={0.05}
        value={value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
    </label>
  )
}
