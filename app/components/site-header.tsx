import { Link, NavLink } from 'react-router'
import { Logo, SmileMark } from '~/brand/logo'
import { useLanguage } from '~/i18n'
import { LanguageToggle } from './language-toggle'

const link =
  'flex min-h-11 items-center whitespace-nowrap font-semibold decoration-2 underline-offset-[6px] hover:underline aria-[current=page]:underline'

/** Small screens, and the home page where the hero shows the full logo, get the mark. */
export function SiteHeader({ markOnly = false }: { markOnly?: boolean }) {
  const { t } = useLanguage()
  return (
    <header className="shell relative z-10 flex w-full items-center justify-between gap-4 py-4 sm:py-6">
      <Link to="/" aria-label={t.nav.home} className="smiles flex min-h-11 items-center">
        <SmileMark className={`h-9 sm:h-10 ${markOnly ? '' : 'sm:hidden'}`} />
        {!markOnly && <Logo brackets={false} className="h-12 max-sm:hidden" />}
      </Link>
      <div className="flex items-center gap-4 sm:gap-8">
        <nav aria-label={t.nav.main} className="flex gap-8">
          <NavLink to="/people" className={link}>
            {t.nav.people}
          </NavLink>
          <Link to="/#about" className={`${link} max-sm:hidden`}>
            {t.nav.about}
          </Link>
        </nav>
        <LanguageToggle />
      </div>
    </header>
  )
}
