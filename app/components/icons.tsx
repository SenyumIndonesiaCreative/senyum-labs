import { useLanguage } from '~/i18n'

const signs = { back: 'M15 5l-7 7 7 7', on: 'M9 5l7 7-7 7', shut: 'M6 6l12 12M18 6L6 18' }

export function Sign({ of }: { of: keyof typeof signs }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={signs[of]} />
    </svg>
  )
}

/** Three short lines that change places every time the order is stirred. */
export function Rows({ stirred }: { stirred: number }) {
  return (
    <svg className="rows" viewBox="0 0 22 22" aria-hidden="true" focusable="false">
      {['M3 5h16', 'M3 11h9', 'M3 17h13'].map((d, i) => (
        <path key={d} d={d} style={{ transform: `translateY(${(((i + stirred) % 3) - i) * 6}px)` }} />
      ))}
    </svg>
  )
}

/** A line that lies flat in silence and hums while the sound is on. */
export function Tone({ on }: { on: boolean }) {
  return (
    <svg className={on ? 'tone on' : 'tone'} viewBox="0 0 24 22" aria-hidden="true" focusable="false">
      <path d="M-12 11q3 -12 6 0t6 0t6 0t6 0t6 0t6 0t6 0" />
    </svg>
  )
}

/** Marks one discipline that was reviewed. Never a mark on the person as a whole. */
export function Tick() {
  const { t } = useLanguage()
  return (
    <svg className="tick" viewBox="0 0 20 20" role="img" aria-label={t.people.verified}>
      <circle cx="10" cy="10" r="10" fill="var(--sun)" />
      <path
        d="M5.6 10.4l3 3 5.8-6.4"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
