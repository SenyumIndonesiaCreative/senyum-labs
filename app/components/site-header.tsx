import { Link, NavLink } from 'react-router'
import { Logo } from '~/brand/logo'
import { useLanguage } from '~/i18n'
import { LanguageToggle } from './language-toggle'

const link =
  'flex min-h-11 items-center whitespace-nowrap font-semibold decoration-2 underline-offset-[6px] hover:underline aria-[current=page]:underline'

export function SiteHeader({ smiling = false }: { smiling?: boolean }) {
  const { t } = useLanguage()
  return (
    <header className="shell relative z-10 flex w-full items-center justify-between gap-3 py-4 sm:py-5">
      <Link to="/" aria-label={t.nav.home} className="smiles flex min-h-11 items-center">
        <Logo smiling={smiling} brackets={false} className="h-9 max-[22rem]:h-7 sm:h-12" />
      </Link>
      <div className="flex items-center gap-2 sm:gap-8">
        <nav aria-label={t.nav.main} className="flex gap-8">
          <NavLink to="/people" className={link}>
            {t.nav.people}
          </NavLink>
          <Link to="/#about" className={`${link} max-md:hidden`}>
            {t.nav.about}
          </Link>
        </nav>
        <LanguageToggle />
      </div>
    </header>
  )
}
