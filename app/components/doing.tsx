import { useEffect, useState, type ComponentProps } from 'react'

/** The Senyum smile as one line that draws itself: again and again while something waits, or `once`. */
export const SmileDrawn = ({ once }: { once?: boolean }) => (
  <svg className={once ? 'drawn once' : 'drawn'} viewBox="850 50 228 228" aria-hidden="true" focusable="false">
    <path pathLength="1" d="M885 154V174C885 224 920 243 963.6 243C1007 243 1042 224 1042 174V154" />
    <rect x="867.4" y="57" width="62" height="62" rx="19" />
    <rect x="998" y="57" width="62" height="62" rx="19" />
  </svg>
)

/** A button for something that takes a moment. The one that was pressed shows the wait, after half a second. */
export function Doing({ busy, disabled, onClick, children, ...rest }: ComponentProps<'button'> & { busy: boolean }) {
  const [mine, setMine] = useState(false)
  useEffect(() => {
    if (mine && !busy) setMine(false)
  }, [mine, busy])
  return (
    <button
      type="button"
      {...rest}
      disabled={busy || disabled}
      onClick={(e) => {
        setMine(true)
        onClick?.(e)
      }}
    >
      {busy && mine && (
        <span className="doing">
          <SmileDrawn />
        </span>
      )}
      {children}
    </button>
  )
}
