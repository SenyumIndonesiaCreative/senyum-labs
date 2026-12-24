import { createContext, use, useCallback, useLayoutEffect, useState, type ReactNode } from 'react'
import type { Lang } from '~/data/types'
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
}

const LanguageContext = createContext<LanguageValue | null>(null)

export function LanguageProvider({ children }: { children: ReactNode }) {
  // Pages are built in English, so the first render must match that.
  const [lang, setState] = useState<Lang>('en')

  useLayoutEffect(() => {
    try {
      if (localStorage.getItem(LANG_KEY) === 'id') setState('id')
    } catch {
      // Storage is blocked: the visitor still gets English and the toggle.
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
