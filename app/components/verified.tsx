/** The check sits in the same rounded square as the logo's eyes. */
export function VerifiedIcon({ onYellow, className = '' }: { onYellow?: boolean; className?: string }) {
  return (
    <svg className={`inline-block size-[1.05em] align-[-0.16em] ${className}`} viewBox="0 0 20 20" aria-hidden="true">
      <rect width="20" height="20" rx="6" fill={onYellow ? 'var(--color-ink)' : 'var(--color-yellow)'} />
      <path d="m5.6 10.4 3 3 5.8-6.4" fill="none" stroke={onYellow ? 'var(--color-yellow)' : 'var(--color-ink)'} strokeWidth="2.4" />
    </svg>
  )
}
