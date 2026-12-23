import { Link } from 'react-router'
import { Logo, SenyumWordmark } from '~/brand/logo'
import { useLanguage } from '~/i18n'
import { Contours } from './contours'

export function SiteFooter() {
  const { t } = useLanguage()
  const link = 'inline-flex min-h-11 items-center font-semibold decoration-2 underline-offset-[6px] hover:underline'
  return (
    <footer className="on-ink relative mt-24 overflow-hidden bg-ink text-white sm:mt-36">
      <Contours className="text-white opacity-[0.045]" />
      <div className="shell relative flex flex-col gap-14 py-14 sm:py-20 lg:flex-row lg:items-end lg:justify-between">
        <Link to="/" aria-label={t.nav.home} className="smiles block w-full max-w-xl text-yellow">
          <Logo className="w-full" />
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-x-16 gap-y-8">
          <nav aria-label={t.footer.links} className="flex flex-col items-start">
            <Link to="/people" className={link}>
              {t.nav.people}
            </Link>
            <Link to="/#about" className={link}>
              {t.nav.about}
            </Link>
          </nav>
          <p className="flex items-center gap-3 pb-2.5 text-meta">
            {t.footer.partOf}
            <SenyumWordmark className="h-6 translate-y-0.5" />
          </p>
        </div>
      </div>
    </footer>
  )
}
