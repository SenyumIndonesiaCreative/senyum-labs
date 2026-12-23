import { Link } from 'react-router'
import { Logo, SenyumWordmark } from '~/brand/logo'
import { useLanguage } from '~/i18n'
import { Contours } from './contours'

export function SiteFooter({ flush = false }: { flush?: boolean }) {
  const { t } = useLanguage()
  const link = 'inline-flex min-h-11 items-center font-semibold decoration-2 underline-offset-[6px] hover:underline'
  return (
    <footer className={`on-ink relative overflow-hidden bg-night text-white ${flush ? '' : 'mt-28 sm:mt-40'}`}>
      <Contours className="text-white opacity-[0.045]" />
      <div className="shell relative py-14 sm:py-20">
        <p className="max-w-[22ch] font-display text-statement font-extrabold tracking-[-0.03em] text-balance">
          {t.footer.line}
        </p>
        <div className="mt-20 flex flex-col gap-12 sm:mt-28 lg:flex-row lg:items-end lg:justify-between">
          <Link to="/" aria-label={t.nav.home} className="smiles block w-full max-w-lg text-yellow">
            <Logo className="w-full" />
          </Link>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4 lg:justify-end">
            <nav aria-label={t.footer.links} className="flex gap-8">
              <Link to="/people" className={link}>
                {t.nav.people}
              </Link>
              <Link to="/#about" className={link}>
                {t.nav.about}
              </Link>
            </nav>
            <p className="flex min-h-11 items-center gap-3">
              {t.footer.partOf}
              <SenyumWordmark className="h-6 translate-y-0.5" />
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}
