import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Logo, SenyumWordmark, SmileMark } from '~/brand/logo'
import { Contours } from '~/components/contours'
import { PeopleGrid } from '~/components/people-grid'
import { SiteFooter } from '~/components/site-footer'
import { SiteHeader } from '~/components/site-header'
import { useLanguage } from '~/i18n'
import { id } from '~/i18n/id'
import { pageMeta } from '~/lib/meta'
import { useVisitOrder } from '~/lib/use-visit-order'

export const meta = () =>
  pageMeta({ title: 'Senyum Labs', description: `${id.hero.tagline} ${id.hero.intro}`, path: '/' })

function Hero() {
  const { t } = useLanguage()
  const [smiling, setSmiling] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSmiling(true), 700)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="on-yellow relative flex min-h-svh flex-col overflow-hidden bg-yellow text-ink">
      <Contours className="opacity-[0.065]" />
      <SiteHeader markOnly />
      <div className="shell relative flex w-full grow flex-col justify-between gap-12 pb-6 pt-6 sm:pb-10">
        <div className="hero-lockup relative my-auto">
          <h1>
            <span className="sr-only">Senyum Labs</span>
            <Logo smiling={smiling} className="w-full" />
          </h1>
          <p className="hero-tagline font-display text-poster font-extrabold tracking-[-0.03em] text-balance">
            {t.hero.tagline}
          </p>
        </div>
        <div className="flex flex-col items-start gap-6 md:flex-row md:items-end md:justify-between">
          <p className="max-w-[34rem] text-lede font-medium">{t.hero.intro}</p>
          <Link
            to="/#people"
            className="inline-flex min-h-14 items-center bg-ink px-7 text-lg font-semibold text-white transition-colors duration-200 hover:bg-white hover:text-ink"
          >
            {t.hero.cta}
          </Link>
        </div>
      </div>
    </div>
  )
}

function About() {
  const { t } = useLanguage()
  return (
    <section id="about" aria-labelledby="about-title" className="shell py-24 sm:py-36">
      <h2 id="about-title" className="sr-only">
        {t.about.title}
      </h2>
      <p className="max-w-[24ch] font-display text-statement font-extrabold tracking-[-0.03em] text-balance sm:max-w-[30ch]">
        {t.about.lead}
      </p>

      <div className="mt-20 grid items-end gap-x-16 gap-y-10 sm:mt-28 md:grid-cols-12">
        <div className="on-yellow relative aspect-square bg-yellow text-ink md:col-span-6 lg:col-span-5">
          <Contours className="opacity-[0.065]" style={{ '--contour-size': '170% auto', '--contour-x': '18%', '--contour-y': '22%' } as React.CSSProperties} />
          <SmileMark className="absolute inset-[22%] size-[56%]" />
        </div>
        <div className="md:col-span-6 lg:col-start-7">
          <SenyumWordmark className="mb-8 h-10 sm:mb-10 sm:h-14" />
          <h3 className="text-title">{t.about.smileTitle}</h3>
          <p className="mt-4 max-w-[36rem] text-lede">{t.about.smileBody}</p>
        </div>
      </div>

      <dl className="mt-24 flex flex-col gap-12 sm:mt-36 sm:gap-16">
        {t.about.values.map((v) => (
          <div key={v.title} className="grid gap-x-16 gap-y-3 md:grid-cols-12 md:items-baseline">
            <dt className="font-display text-statement font-extrabold tracking-[-0.03em] md:col-span-6">{v.title}</dt>
            <dd className="max-w-[36rem] text-lede text-muted md:col-span-6 lg:col-start-7">{v.body}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function People() {
  const { t } = useLanguage()
  const list = useVisitOrder()
  return (
    <section id="people" aria-labelledby="people-title" className="shell pt-4">
      <div className="mb-12 flex flex-col gap-x-16 gap-y-6 sm:mb-16 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 id="people-title" className="text-poster">
            {t.people.title}
          </h2>
          <p className="mt-5 text-lede">{t.people.landingIntro}</p>
          <p className="mt-1 text-meta text-muted">{t.people.sample}</p>
        </div>
        <Link
          to="/people"
          className="inline-flex min-h-14 shrink-0 items-center self-start bg-yellow px-7 text-lg font-semibold text-ink transition-colors duration-200 hover:bg-ink hover:text-white md:self-auto dark:hover:bg-white dark:hover:text-ink"
        >
          {t.people.searchLink}
        </Link>
      </div>
      <PeopleGrid people={list} />
    </section>
  )
}

export default function Home() {
  return (
    <>
      <Hero />
      <main id="main">
        <About />
        <People />
      </main>
      <SiteFooter />
    </>
  )
}
