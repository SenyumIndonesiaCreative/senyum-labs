import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { Logo } from '~/brand/logo'
import type { Lang } from '~/data/types'
import { useLanguage } from '~/i18n'
import { soft } from '~/lib/motion'
import { HereLink } from './here-link'

const other: Record<Lang, { lang: Lang; name: string; label: string }> = {
  en: { lang: 'id', name: 'Indonesia', label: 'Ganti ke Bahasa Indonesia' },
  id: { lang: 'en', name: 'English', label: 'Switch to English' },
}

/** Steps aside while scrolling down and comes back on the way up. */
export function SiteHeader() {
  const { lang, setLang, t } = useLanguage()
  const { pathname } = useLocation()
  const bar = useRef<HTMLElement>(null)
  const next = other[lang]

  useEffect(() => {
    let was = scrollY
    const look = () => {
      const c = bar.current?.classList
      if (!c) return
      const y = scrollY
      const story = document.querySelector<HTMLElement>('.story')
      c.toggle('solid', y > 40 && !(story && y < story.offsetHeight - innerHeight * 0.9))
      if (Math.abs(y - was) > 6 || y < 60) {
        c.toggle('away', y > was && y > 200)
        was = y
      }
    }
    bar.current?.classList.remove('away', 'light')
    look()
    addEventListener('scroll', look, { passive: true })
    return () => removeEventListener('scroll', look)
  }, [pathname])

  return (
    <header className="bar" ref={bar}>
      <a className="skip" href="#main">
        {t.nav.skip}
      </a>
      <HereLink className="home" to="/" aria-label={t.nav.home}>
        <Logo />
      </HereLink>
      <nav aria-label={t.nav.main}>
        <HereLink to="/#people">{t.nav.people}</HereLink>
        <HereLink to="/#lines">{t.nav.lines}</HereLink>
      </nav>
      {/* Offers the other language, written in that language. */}
      <button
        type="button"
        className="lang"
        lang={next.lang}
        aria-label={next.label}
        onClick={() => void soft(() => setLang(next.lang))}
      >
        {next.name}
      </button>
    </header>
  )
}
