import { createContext, use, useCallback, useLayoutEffect, useState, type ReactNode } from 'react'
import type { Lang } from '~/data/types'
import { en } from './en'
import { id, type Messages } from './id'

const messages: Record<Lang, Messages> = { id, en }
export const LANG_KEY = 'senyum-labs:lang'

interface LanguageValue {
  lang: Lang
  t: Messages
  setLang: (lang: Lang) => void
}

const LanguageContext = createContext<LanguageValue | null>(null)

export function LanguageProvider({ children }: { children: ReactNode }) {
  // Pages are built in Indonesian, so the first render must match that.
  const [lang, setState] = useState<Lang>('id')

  useLayoutEffect(() => {
    try {
      if (localStorage.getItem(LANG_KEY) === 'en') setState('en')
    } catch {
      // Storage is blocked: the visitor still gets Indonesian and the toggle.
    }
  }, [])

  useLayoutEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.classList.remove('await-lang')
  }, [lang])

  const setLang = useCallback((next: Lang) => {
    setState(next)
    try {
      localStorage.setItem(LANG_KEY, next)
    } catch {
      // The choice lasts for this page view only.
    }
  }, [])

  return <LanguageContext value={{ lang, t: messages[lang], setLang }}>{children}</LanguageContext>
}

export function useLanguage(): LanguageValue {
  const value = use(LanguageContext)
  if (!value) throw new Error('useLanguage must be used inside LanguageProvider')
  return value
}
