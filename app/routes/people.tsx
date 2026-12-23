import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { PeopleGrid } from '~/components/people-grid'
import { SiteFooter } from '~/components/site-footer'
import { SiteHeader } from '~/components/site-header'
import { disciplines, groups } from '~/data/disciplines'
import { useLanguage } from '~/i18n'
import { id } from '~/i18n/id'
import { emptyFilter, filterPeople, isFiltered, readFilter, writeFilter, type DirectoryFilter } from '~/lib/directory'
import { pageMeta } from '~/lib/meta'
import { useVisitOrder } from '~/lib/use-visit-order'

export const meta = () =>
  pageMeta({ title: id.people.title, description: id.people.landingIntro, path: '/people' })

const field =
  'min-h-12 w-full border-0 border-b-2 border-text bg-transparent px-0 text-body text-text placeholder:text-muted'

export default function People() {
  const { lang, t } = useLanguage()
  const list = useVisitOrder()
  const [params, setParams] = useSearchParams()

  // The page is built without a query string, so filters apply after the first render.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const filter = useMemo(() => (mounted ? readFilter(params) : emptyFilter), [mounted, params])
  const update = (change: Partial<DirectoryFilter>) =>
    setParams(writeFilter({ ...filter, ...change }), { replace: true, preventScrollReset: true })

  const shown = useMemo(() => filterPeople(list, filter), [list, filter])
  const filtered = isFiltered(filter)

  return (
    <>
      <SiteHeader />
      <main id="main" className="shell pt-10 sm:pt-16">
        <h1 className="text-poster">{t.people.title}</h1>
        <p className="mt-5 max-w-[40rem] text-lede">{t.people.directoryIntro}</p>
        <p className="mt-1 text-meta text-muted">{t.people.sample}</p>

        <form role="search" className="mt-12 flex flex-col gap-8 sm:mt-16" onSubmit={(e) => e.preventDefault()}>
          <fieldset>
            <legend className="text-meta font-semibold">{t.people.discipline}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {[{ id: '', name: t.people.all }, ...disciplines.map((d) => ({ id: d.id, name: d.name[lang] }))].map((d) => (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={filter.discipline === d.id}
                  onClick={() => update({ discipline: d.id })}
                  className="min-h-11 bg-tile px-4 font-semibold transition-colors duration-150 hover:bg-line aria-pressed:bg-yellow aria-pressed:text-ink"
                >
                  {d.name}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid items-end gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]">
            <label className="block">
              <span className="text-meta font-semibold">{t.people.search}</span>
              <input
                type="search"
                autoComplete="off"
                value={filter.query}
                placeholder={t.people.searchPlaceholder}
                onChange={(e) => update({ query: e.target.value })}
                className={field}
              />
            </label>
            <label className="block">
              <span className="text-meta font-semibold">{t.people.group}</span>
              <select value={filter.group} onChange={(e) => update({ group: e.target.value })} className={field}>
                <option value="">{t.people.allGroups}</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name[lang]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-h-12 items-center gap-3 font-semibold">
              <input
                type="checkbox"
                checked={filter.verifiedOnly}
                onChange={(e) => update({ verifiedOnly: e.target.checked })}
                className="check"
              />
              {t.people.verifiedOnly}
            </label>
          </div>
        </form>

        <div className="mb-8 mt-12 flex min-h-11 items-center gap-6">
          <h2 className="font-sans text-body font-semibold tracking-normal" role="status">
            {t.people.count(shown.length)}
          </h2>
          {filtered && (
            <button
              type="button"
              onClick={() => update(emptyFilter)}
              className="min-h-11 font-semibold underline decoration-2 underline-offset-[6px]"
            >
              {t.people.reset}
            </button>
          )}
        </div>

        {shown.length > 0 ? (
          <PeopleGrid people={shown} />
        ) : (
          <div className="py-16">
            <p className="font-display text-title font-extrabold">{t.people.emptyTitle}</p>
            <p className="mt-3 max-w-[34rem] text-lede text-muted">{t.people.emptyBody}</p>
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  )
}
