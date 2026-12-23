import type { Lang } from '~/data/types'
import { useLanguage } from '~/i18n'

const options: { lang: Lang; short: string; name: string }[] = [
  { lang: 'id', short: 'ID', name: 'Bahasa Indonesia' },
  { lang: 'en', short: 'EN', name: 'English' },
]

export function LanguageToggle() {
  const { lang, t, setLang } = useLanguage()
  return (
    <div role="group" aria-label={t.nav.language} className="flex">
      {options.map((o) => (
        <button
          key={o.lang}
          type="button"
          lang={o.lang}
          aria-label={o.name}
          aria-pressed={lang === o.lang}
          onClick={() => setLang(o.lang)}
          className="grid size-11 place-items-center font-semibold decoration-2 underline-offset-[6px] opacity-65 hover:opacity-100 aria-pressed:underline aria-pressed:opacity-100"
        >
          {o.short}
        </button>
      ))}
    </div>
  )
}
