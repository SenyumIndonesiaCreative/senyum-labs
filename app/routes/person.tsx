import { ArrowLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowLeft'
import { Link } from 'react-router'
import { Contours, fingerprint } from '~/components/contours'
import { DisciplineList } from '~/components/discipline-list'
import { Figure } from '~/components/figure'
import { PeopleGrid } from '~/components/people-grid'
import { Portrait } from '~/components/portrait'
import { SiteFooter } from '~/components/site-footer'
import { SiteHeader } from '~/components/site-header'
import { findPerson } from '~/data/people'
import { useLanguage } from '~/i18n'
import { pageMeta } from '~/lib/meta'
import { useVisitOrder } from '~/lib/use-visit-order'
import type { Route } from './+types/person'
import NotFound from './not-found'

export const meta = ({ params }: Route.MetaArgs) => {
  const person = findPerson(params.username)
  return person
    ? pageMeta({ title: person.name, description: person.intro, path: `/people/${person.username}` })
    : [{ title: 'Senyum Labs' }]
}

/** A simple profile for Phase 1. The portfolio, tabs and posts arrive in Phase 2. */
export default function PersonPage({ params }: Route.ComponentProps) {
  const { t } = useLanguage()
  const list = useVisitOrder()
  const person = findPerson(params.username)
  if (!person) return <NotFound />

  // The four after this person in the visit's order, so everyone gets a turn.
  const at = list.indexOf(person)
  const others = [...list.slice(at + 1), ...list.slice(0, at)].slice(0, 4)

  return (
    <>
      <main id="main">
        <div className="on-yellow relative overflow-hidden bg-yellow text-ink">
          <Contours className="opacity-[0.065]" style={fingerprint(person.username)} />
          <SiteHeader />
          <div className="shell relative grid gap-x-16 gap-y-10 pt-4 md:grid-cols-12">
            <div className="flex flex-col items-start justify-between gap-12 md:col-span-7 md:pb-16">
              <Link
                to="/people"
                className="inline-flex min-h-11 items-center gap-2 font-semibold decoration-2 underline-offset-[6px] hover:underline"
              >
                <ArrowLeftIcon weight="bold" className="size-5" aria-hidden="true" />
                {t.person.back}
              </Link>
              <div>
                <h1 className="text-poster">{person.name}</h1>
                <p lang={person.introLang} className="mt-6 max-w-[34rem] text-lede font-medium">
                  {person.intro}
                </p>
                <h2 className="sr-only">{t.person.disciplines}</h2>
                <DisciplineList items={person.disciplines} onYellow className="mt-6 text-lede font-semibold" />
              </div>
            </div>
            <div className="mx-auto w-full max-w-[26rem] md:col-span-5">
              {person.photo ? (
                <Portrait person={person} />
              ) : (
                <div className="@container relative aspect-square">
                  <Figure name={person.name} />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="shell">
          <section className="pb-24 pt-20 sm:pb-32 sm:pt-28">
            <h2 className="max-w-[18ch] text-statement tracking-[-0.03em]">{t.person.soonTitle}</h2>
            <p className="mt-5 max-w-[34rem] text-lede text-muted">{t.person.soonBody}</p>
            <p className="mt-2 max-w-[34rem] text-meta text-muted">{t.people.sample}</p>
          </section>
          <section aria-labelledby="others-title">
            <h2 id="others-title" className="mb-10 text-title">
              {t.person.others}
            </h2>
            <PeopleGrid people={others} />
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
