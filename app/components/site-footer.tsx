import { Logo, SenyumWordmark } from '~/brand/logo'
import { calm } from '~/garis/stage'
import { useLanguage } from '~/i18n'

/** The slim one sits under a portfolio, so the page stays about the person. */
export function SiteFooter({ slim }: { slim: boolean }) {
  const { t } = useLanguage()
  const toTop = () => {
    scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' })
    document.querySelector<HTMLElement>('.home')?.focus({ preventScroll: true })
  }
  return (
    <footer className={slim ? 'foot slim' : 'foot'}>
      {!slim && (
        <>
          <p className="big">{t.footer.line}</p>
          <Logo />
        </>
      )}
      <div className="end">
        <span className="sic">
          {t.footer.partOf} <SenyumWordmark />
        </span>
        <p>{t.footer.sample}</p>
        <button type="button" onClick={toTop}>
          {t.nav.top}
        </button>
      </div>
    </footer>
  )
}
