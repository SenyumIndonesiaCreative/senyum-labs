import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { Logo } from '~/brand/logo'
import type { Lang } from '~/data/types'
import { useLanguage } from '~/i18n'
import { quietly } from '~/lib/motion'
import { plainWay } from '~/lib/ways'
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
  // The menu keeps a line under the part of the site you are in.
  const [here, setHere] = useState<'people' | 'lines'>()

  useEffect(() => {
    let was = scrollY
    const inPeople = plainWay(pathname).startsWith('/people')
    // Found once, because looking through the page on every scroll takes longer the more people are on it.
    const story = document.querySelector<HTMLElement>('.story')
    const parts = { people: document.getElementById('people'), lines: document.getElementById('lines') }
    const passed = (part: HTMLElement | null) => (part?.getBoundingClientRect().top ?? Infinity) < innerHeight / 2
    const look = () => {
      const c = bar.current?.classList
      if (!c) return
      const y = scrollY
      setHere(passed(parts.lines) ? 'lines' : inPeople || passed(parts.people) ? 'people' : undefined)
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
        <HereLink to="/#people" aria-current={here === 'people' || undefined}>
          {t.nav.people}
        </HereLink>
        <HereLink to="/#lines" aria-current={here === 'lines' || undefined}>
          {t.nav.lines}
        </HereLink>
      </nav>
      {/* Offers the other language, written in that language. */}
      <button
        type="button"
        className="lang"
        lang={next.lang}
        aria-label={next.label}
        onClick={() => void quietly(() => setLang(next.lang))}
      >
        {next.name}
      </button>
    </header>
  )
}
