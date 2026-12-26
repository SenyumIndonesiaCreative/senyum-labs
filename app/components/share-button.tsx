import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '~/i18n'
import { share } from '~/lib/share'
import { Roll } from './roll'

/** An arrow that leaves its tray. Once the link is copied, a check is drawn in its place. */
const Leaving = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path className="tray" d="M5 12.5v6.3h14v-6.3" />
    <path className="leaves" d="M12 14.5V4M7.8 8L12 3.8 16.2 8" />
    <path className="check" pathLength="1" d="M7.5 9.2l3.4 3.6 6-7.6" />
  </svg>
)

interface Props {
  title: string
  /** Within the site, such as /people/ayu. */
  path: string
  label: string
  /** Only the sign, for a place with little room. What happened then shows in a small note. */
  small?: boolean
}

/** Shares a person or a post: with the phone's own list of apps, or as a copied link. */
export function ShareButton({ title, path, label, small }: Props) {
  const t = useLanguage().t.share
  const [news, setNews] = useState<'copied' | 'failed'>()
  // The words stay while the note fades away.
  const said = useRef<'copied' | 'failed'>('copied')
  if (news) said.current = news
  useEffect(() => {
    if (!news) return
    const enough = setTimeout(() => setNews(undefined), 2600)
    return () => clearTimeout(enough)
  }, [news])
  // Another post, another link.
  useEffect(() => setNews(undefined), [path])

  const kind = [small ? 'orb send' : 'backto send', news === 'copied' && 'sent'].filter(Boolean).join(' ')
  return (
    <>
      <button type="button" className={kind} aria-label={label} onClick={() => void share(title, path).then(setNews)}>
        <Leaving />
        {!small && <Roll text={news ? t[news] : t.word} up={!!news} />}
      </button>
      <p className={news ? 'aside in' : 'aside'} role="status">
        <span aria-hidden={!news}>{t[said.current]}</span>
      </p>
    </>
  )
}
