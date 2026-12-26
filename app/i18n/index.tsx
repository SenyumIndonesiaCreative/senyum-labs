import { createContext, use, useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { Lang } from '~/data/types'
import { inLanguage, isInBoth, languageOf } from '~/lib/ways'
import { en, type Messages } from './en'
import { id } from './id'

const messages: Record<Lang, Messages> = { en, id }
export const LANG_KEY = 'senyum-labs:lang'

/** Whether this device was ever told which language to use. */
export function wasLanguageChosen(): boolean {
  try {
    return localStorage.getItem(LANG_KEY) !== null
  } catch {
    return false
  }
}

interface LanguageValue {
  lang: Lang
  t: Messages
  setLang: (lang: Lang) => void
  /** The address of a page in the language that shows now. Every link to a page of the site goes through it. */
  way: (to: string) => string
}

const LanguageContext = createContext<LanguageValue | null>(null)

/**
 * A visitor's own choice comes first, on every page. Without one, the address decides, and nothing is
 * guessed from the browser or the country.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const here = useLocation()
  const navigate = useNavigate()
  const { pathname } = here
  // The first render must match what was built, so the choice comes right after it.
  const [chosen, setChosen] = useState<Lang>()
  // A page with only one address goes on in the language of the page before it.
  const before = useRef(languageOf(pathname))
  if (isInBoth(pathname)) before.current = languageOf(pathname)
  const lang = chosen ?? before.current

  useLayoutEffect(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY)
      if (saved === 'id' || saved === 'en') setChosen(saved)
    } catch {
      // Storage is blocked: the visitor still gets the language of the address, and the toggle.
    }
  }, [])

  useLayoutEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.classList.remove('await-lang')
  }, [lang, pathname])

  // The address follows a choice, so that a copied link shows what its sender saw.
  useLayoutEffect(() => {
    if (!chosen || !isInBoth(pathname) || languageOf(pathname) === chosen) return
    void navigate(inLanguage(pathname, chosen) + here.search + here.hash, {
      replace: true,
      preventScrollReset: true,
      state: here.state,
    })
  }, [chosen, pathname])

  const way = useCallback((to: string) => inLanguage(to, lang), [lang])

  const setLang = useCallback((next: Lang) => {
    setChosen(next)
    try {
      localStorage.setItem(LANG_KEY, next)
    } catch {
      // The choice lasts for this page view only.
    }
  }, [])

  const value = useMemo(() => ({ lang, t: messages[lang], setLang, way }), [lang, setLang, way])
  return <LanguageContext value={value}>{children}</LanguageContext>
}

/** The words for a page that is being described rather than shown. */
export const wordsFor = (path: string): Messages => messages[languageOf(path)]

export function useLanguage(): LanguageValue {
  const value = use(LanguageContext)
  if (!value) throw new Error('useLanguage must be used inside LanguageProvider')
  return value
}
