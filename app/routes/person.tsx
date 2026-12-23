import { Link } from 'react-router'
import { DisciplineList } from '~/components/discipline-list'
import { Portrait } from '~/components/portrait'
import { SiteFooter } from '~/components/site-footer'
import { SiteHeader } from '~/components/site-header'
import { findPerson } from '~/data/people'
import { useLanguage } from '~/i18n'
import { pageMeta } from '~/lib/meta'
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
  const person = findPerson(params.username)
  if (!person) return <NotFound />
  return (
    <>
      <SiteHeader />
      <main id="main" className="shell pt-6 sm:pt-10">
        <Link
          to="/people"
          className="inline-flex min-h-11 items-center font-semibold underline decoration-2 underline-offset-[6px]"
        >
          {t.person.back}
        </Link>
        <div className="mt-6 grid gap-x-16 gap-y-10 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <Portrait person={person} smiling />
          </div>
          <div className="md:col-span-7">
            <h1 className="text-poster">{person.name}</h1>
            <p lang={person.introLang} className="mt-6 max-w-[34rem] text-lede">
              {person.intro}
            </p>
            <h2 className="sr-only">{t.person.disciplines}</h2>
            <DisciplineList items={person.disciplines} className="mt-6 text-lede font-semibold" />
            <div className="mt-14">
              <p className="font-display text-title font-extrabold">{t.person.soonTitle}</p>
              <p className="mt-2 text-muted">{t.person.soonBody}</p>
              <p className="text-muted">{t.people.sample}</p>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
