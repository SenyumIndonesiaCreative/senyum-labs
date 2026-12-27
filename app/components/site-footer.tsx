import { LogoInLetters, ParentLogo } from '~/brand/logo'
import { SIC_PAGE } from '~/brand/sic'
import { isOpen } from '~/data/source'
import { useLanguage } from '~/i18n'
import { arrive } from '~/lib/arrive'
import { travel } from '~/lib/motion'
import { Edge } from './edge'
import { Rise } from './rise'
import { Rope } from './rope'

/** The slim one sits under a portfolio, so the page stays about the person. */
export function SiteFooter({ slim }: { slim: boolean }) {
  const { t } = useLanguage()
  const toTop = () => {
    travel(0)
    document.querySelector<HTMLElement>('.home')?.focus({ preventScroll: true })
  }
  return (
    <footer className={slim ? 'foot slim' : 'foot'}>
      {!slim && (
        <>
          <Edge />
          <Rise as="p" className="big">
            {t.footer.line}
          </Rise>
          <Rope note={523.3} />
          <LogoInLetters />
        </>
      )}
      <div className="end">
        <span className="sic up" ref={arrive}>
          {t.footer.partOf}{' '}
          {SIC_PAGE ? (
            <a className="to-parent" href={SIC_PAGE}>
              <ParentLogo />
            </a>
          ) : (
            <ParentLogo />
          )}
        </span>
        {!isOpen && (
          <p className="up" ref={arrive}>
            {t.footer.sample}
          </p>
        )}
        <button type="button" className="up" ref={arrive} onClick={toTop}>
          {t.nav.top}
        </button>
      </div>
    </footer>
  )
}
