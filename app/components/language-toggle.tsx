import type { Lang } from '~/data/types'
import { useLanguage } from '~/i18n'

const other: Record<Lang, { lang: Lang; short: string; name: string; label: string }> = {
  en: { lang: 'id', short: 'ID', name: 'Indonesia', label: 'Ganti ke Bahasa Indonesia' },
  id: { lang: 'en', short: 'EN', name: 'English', label: 'Switch to English' },
}

/** Offers the other language, written in that language. */
export function LanguageToggle() {
  const { lang, setLang } = useLanguage()
  const next = other[lang]
  return (
    <button
      type="button"
      lang={next.lang}
      aria-label={next.label}
      onClick={() => setLang(next.lang)}
      className="-mr-2 flex min-h-11 min-w-11 items-center justify-center px-2 font-semibold decoration-2 underline-offset-[6px] hover:underline"
    >
      <span className="sm:hidden">{next.short}</span>
      <span className="max-sm:hidden">{next.name}</span>
    </button>
  )
}
