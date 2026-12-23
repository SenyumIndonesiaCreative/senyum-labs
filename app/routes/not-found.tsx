import { Link } from 'react-router'
import { SiteFooter } from '~/components/site-footer'
import { SiteHeader } from '~/components/site-header'
import { useLanguage } from '~/i18n'

export const meta = () => [{ title: 'Senyum Labs' }]

export default function NotFound() {
  const { t } = useLanguage()
  return (
    <>
      <SiteHeader />
      <main id="main" className="shell py-20 sm:py-32">
        <h1 className="max-w-[12ch] text-poster">{t.notFound.title}</h1>
        <p className="mt-6 text-lede">{t.notFound.body}</p>
        <Link to="/" className="mt-10 inline-flex min-h-14 items-center bg-yellow px-7 text-lg font-semibold text-ink">
          {t.notFound.cta}
        </Link>
      </main>
      <SiteFooter />
    </>
  )
}
