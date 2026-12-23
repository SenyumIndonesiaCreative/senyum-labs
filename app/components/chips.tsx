import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'

export interface Choice {
  value: string
  label: ReactNode
}

/** A row of choices. The dark drop behind the chosen one slides to the next choice. */
export function Chips({
  name,
  label,
  choices,
  value,
  onChange,
}: {
  name: string
  label: string
  choices: Choice[]
  value: string
  onChange: (value: string) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const drop = useRef<HTMLElement>(null)
  const placed = useRef(false)

  const glide = useCallback((jump: boolean) => {
    const to = root.current?.querySelector('input:checked + span')
    if (!root.current || !drop.current || !to) return
    const a = root.current.getBoundingClientRect()
    const b = to.getBoundingClientRect()
    const s = drop.current.style
    if (jump) s.transition = 'none'
    s.width = `${b.width}px`
    s.height = `${b.height}px`
    s.transform = `translate(${b.left - a.left + root.current.scrollLeft}px, ${b.top - a.top}px)`
    if (jump) {
      void drop.current.offsetWidth
      s.transition = ''
    }
  }, [])

  // Runs on every render, because a new language changes the widths too.
  const before = useRef(value)
  useLayoutEffect(() => {
    glide(!placed.current || before.current === value)
    placed.current = true
    before.current = value
  })
  useEffect(() => {
    const settle = () => glide(true)
    addEventListener('resize', settle)
    void document.fonts?.ready.then(settle)
    return () => removeEventListener('resize', settle)
  }, [glide])

  return (
    <div className="chips" role="radiogroup" aria-label={label} ref={root}>
      <i className="glide" aria-hidden="true" ref={drop} />
      {choices.map((c) => (
        <label key={c.value}>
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
}
