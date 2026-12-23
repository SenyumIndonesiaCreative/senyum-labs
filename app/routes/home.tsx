import { useEffect, useState, type CSSProperties, type PointerEvent } from 'react'
import { Link } from 'react-router'
import { SmileMark } from '~/brand/logo'
import { Contours } from '~/components/contours'
import { FamilyWall } from '~/components/family-wall'
import { Figure } from '~/components/figure'
import { PeopleGrid } from '~/components/people-grid'
import { SiteFooter } from '~/components/site-footer'
import { SiteHeader } from '~/components/site-header'
import { useLanguage } from '~/i18n'
import { en } from '~/i18n/en'
import { pageMeta } from '~/lib/meta'
import { useVisitOrder } from '~/lib/use-visit-order'

export const meta = () => pageMeta({ title: 'Senyum Labs', description: en.hero.intro, path: '/' })

/** Turns the eyes inside the element towards the pointer. */
function lookAtPointer(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return
  for (const el of e.currentTarget.querySelectorAll<HTMLElement>('[data-looks]')) {
    const box = el.getBoundingClientRect()
    const x = (e.clientX - box.left - box.width / 2) / (innerWidth / 2)
    const y = (e.clientY - box.top) / (innerHeight / 2)
    el.style.setProperty('--look-x', Math.max(-1, Math.min(1, x)).toFixed(2))
    el.style.setProperty('--look-y', Math.max(-1, Math.min(1, y)).toFixed(2))
  }
}

/** A family photo: the logo's brackets are the viewfinder, and everyone smiles once for the picture. */
function Hero() {
  const { t } = useLanguage()
  const list = useVisitOrder()
  const [smiling, setSmiling] = useState(false)
  const [posing, setPosing] = useState(false)
  useEffect(() => {
    const timers = [setTimeout(() => setSmiling(true), 1500)]
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      timers.push(setTimeout(() => setPosing(true), 1500), setTimeout(() => setPosing(false), 3300))
    }
    return () => timers.forEach(clearTimeout)
  }, [])

  return (
    <div
      onPointerMove={lookAtPointer}
      className="hero on-yellow relative flex min-h-svh flex-col overflow-hidden bg-yellow text-ink"
    >
      <Contours className="opacity-[0.065]" />
      <SiteHeader smiling={smiling} />
      <div className="shell relative flex w-full grow flex-col">
        <div className="hero-frame brackets relative flex grow flex-col">
          <h1 lang="id" className="hero-tagline">
            <span>
              <span>Kenali</span> <span>orangnya,</span>
            </span>{' '}
            <span>
              <span>lalu</span> <span>karyanya</span>
            </span>
          </h1>
          <div className="mb-4 mt-[max(1.25rem,3svh)] flex flex-col items-start gap-6 md:flex-row md:items-end md:justify-between">
            <p className="max-w-[31rem] text-lede font-medium">{t.hero.intro}</p>
            <Link to="/#people" className="button button-ink hero-cta">
              {t.hero.cta}
            </Link>
          </div>
          <ul data-visit-order aria-label={t.hero.lineup} className="lineup">
            {list.slice(0, 7).map((person, i) => (
              <li key={person.username} style={{ '--i': i } as CSSProperties}>
                <Link to={`/people/${person.username}`} className="person-link" data-looks>
                  <span className="lineup-name">{person.name.split(' ')[0]}</span>
                  <Figure name={person.name} smiling={posing} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

/** The value behind everything here, set as large as the page allows, with the logo's smile as its "u". */
function Kekeluargaan() {
  const { t } = useLanguage()
  return (
    <section id="about" aria-labelledby="about-title" className="shell pb-28 pt-28 sm:pb-44 sm:pt-44">
      <div className="@container">
        <h2 id="about-title" lang="id" className="big-word">
          <span className="sr-only">Kekeluargaan</span>
          <span aria-hidden="true">
            Kekel
            <SmileMark />
            argaan
          </span>
        </h2>
      </div>
      <div className="mt-10 grid sm:mt-16 md:grid-cols-12">
        <div className="md:col-span-8 md:col-start-5">
          <p className="max-w-[26ch] font-display text-statement font-extrabold tracking-[-0.03em] text-balance">
            {t.about.meaning}
          </p>
          <p className="mt-6 max-w-[34rem] text-lede text-muted sm:mt-8">{t.about.body}</p>
        </div>
      </div>
    </section>
  )
}

const greetings = [
  { lang: 'id', text: 'Halo!' },
  { lang: 'su', text: 'Sampurasun!' },
  { lang: 'jv', text: 'Sugeng rawuh!' },
  { lang: 'bbc', text: 'Horas!' },
  { lang: 'en', text: 'Hello!' },
]

function HouseRules() {
  const { t } = useLanguage()
  const cell = 'relative flex flex-col overflow-clip p-6 sm:p-10'
  const title = 'max-w-[16ch] text-title'
  const body = 'mt-3 max-w-[28rem]'
  return (
    <section aria-labelledby="house-title" className="shell">
      <h2 id="house-title" className="text-poster">
        {t.house.title}
      </h2>
      <div className="mt-10 grid gap-4 sm:mt-14 sm:gap-6 lg:grid-cols-12">
        <div className={`${cell} on-yellow justify-between gap-12 bg-yellow text-ink lg:col-span-7 lg:row-span-2`}>
          <div>
            <h3 className="max-w-[14ch] text-statement tracking-[-0.03em]">{t.house.front.title}</h3>
            <p className="mt-4 max-w-[30rem] text-lede">{t.house.front.body}</p>
          </div>
          <div className="flex flex-col">
            <FamilyWall />
          </div>
        </div>
        <div className={`${cell} bg-night pb-0! text-white lg:col-span-5`}>
          <h3 className={title}>{t.house.room.title}</h3>
          <p className={`${body} mb-10 text-white/75`}>{t.house.room.body}</p>
          <div className="house" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <span key={i} className="window" style={{ '--i': (i * 5) % 8 } as CSSProperties}>
                <i />
                <i />
              </span>
            ))}
          </div>
        </div>
        <div className={`${cell} bg-face lg:col-span-5`}>
          <h3 className={title}>{t.house.voice.title}</h3>
          <p className={body}>{t.house.voice.body}</p>
          <ul className="mt-10 flex flex-wrap gap-x-5 gap-y-1 font-display text-statement font-extrabold tracking-[-0.03em]">
            {greetings.map((g) => (
              <li key={g.lang} lang={g.lang} className="whitespace-nowrap">
                {g.text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

function People() {
  const { t } = useLanguage()
  const list = useVisitOrder()
  return (
    <section id="people" aria-labelledby="people-title" className="shell pb-28 pt-28 sm:pb-44 sm:pt-44">
      <h2 id="people-title" className="text-poster">
        {t.people.title}
      </h2>
      <p className="mt-6 max-w-[34rem] text-lede">{t.people.landingIntro}</p>
      <p className="mt-2 max-w-[34rem] text-meta text-muted">{t.people.sample}</p>
      <Link to="/people" className="button button-yellow mt-8">
        {t.people.searchLink}
      </Link>
      <div className="mt-14 sm:mt-20">
        <PeopleGrid people={list} />
      </div>
    </section>
  )
}

function FamilySmile() {
  const { t } = useLanguage()
  return (
    <section
      onPointerMove={lookAtPointer}
      aria-labelledby="smile-title"
      className="on-yellow relative overflow-hidden bg-yellow text-ink"
    >
      <Contours
        className="opacity-[0.065]"
        style={{ '--contour-flip': -1 } as CSSProperties}
      />
      <div className="shell relative flex flex-col items-center py-20 text-center sm:py-28">
        <div data-looks className="big-smile">
          <SmileMark />
        </div>
        <h2 id="smile-title" className="mt-12 max-w-[14ch] text-poster sm:mt-16">
          {t.smile.title}
        </h2>
        <p className="mt-6 max-w-[34rem] text-lede font-medium">{t.smile.body}</p>
      </div>
    </section>
  )
}

export default function Home() {
  return (
    <>
      <Hero />
      <main id="main">
        <Kekeluargaan />
        <HouseRules />
        <People />
        <FamilySmile />
      </main>
      <SiteFooter flush />
    </>
  )
}
