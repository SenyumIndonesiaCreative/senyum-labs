import { disciplineName } from '~/data/disciplines'
import { useLanguage } from '~/i18n'

const signs = {
  back: 'M15 5l-7 7 7 7',
  on: 'M9 5l7 7-7 7',
  shut: 'M6 6l12 12M18 6L6 18',
  down: 'M6 9.5l6 6 6-6',
  again: 'M4.5 4.8v4.7h4.7M4.9 9.4a7.9 7.9 0 1 1-.6 4.4',
  play: 'M8 5.2v13.6L19 12z',
  page: 'M7.5 3.8h6.2l3.8 3.8v12.6h-10zM10.5 12h4M10.5 15.6h4',
  add: 'M12 5v14M5 12h14',
  save: 'M12 4v11M7 10.5l5 5 5-5M5.5 20h13',
  lock: 'M6.5 10.5h11v9h-11zM8.8 10.5V8a3.2 3.2 0 0 1 6.4 0v2.5',
  grip: 'M4 8.5h16M4 15.5h16',
  go: 'M3 12h17M14 6l6 6-6 6',
  wide: 'M4.5 9V4.5H9M19.5 9V4.5H15M4.5 15v4.5H9M19.5 15v4.5H15',
  small: 'M9 4.5V9H4.5M15 4.5V9h4.5M9 19.5V15H4.5M15 19.5V15h4.5',
}

export function Sign({ of }: { of: keyof typeof signs }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={signs[of]} />
    </svg>
  )
}

/** Someone: a head resting on their shoulders. */
export function Someone() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle className="head" cx="12" cy="8" r="5" />
      <path className="shoulders" d="M4 21a8 8 0 0 1 16 0" />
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

/** The rim of the badge: a circle with ten soft waves. */
const seal = Array.from({ length: 120 }, (_, i) => {
  const turn = (i / 120) * Math.PI * 2
  const r = 11.35 + 0.55 * Math.cos(10 * turn)
  return `${(12 + r * Math.sin(turn)).toFixed(2)} ${(12 - r * Math.cos(turn)).toFixed(2)}`
}).join('L')

/**
 * Marks one discipline that was reviewed. Never a mark on the person as a whole.
 * One eye, and a Senyum mouth that ends as a check, so it winks. `Meaning` explains it.
 */
export function Tick({ of }: { of: string }) {
  const { lang, t } = useLanguage()
  return (
    <svg className="tick" data-of={disciplineName(of, lang)} viewBox="0 0 24 24" role="img" aria-label={t.people.verified}>
      <path className="seal" d={`M${seal}Z`} />
      <rect className="eye" x="6.7" y="6.6" width="3.5" height="3.5" rx="1.05" />
      <path className="check" pathLength="1" d="M6.6 12.6c.6 4.3 4.9 5.4 7.2 2.2l4.3-6.4" />
    </svg>
  )
}
