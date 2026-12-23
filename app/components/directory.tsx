import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { disciplines } from '~/data/disciplines'
import { people } from '~/data/people'
import type { Person } from '~/data/types'
import { calm } from '~/garis/stage'
import { useLanguage } from '~/i18n'
import { emptyFilter, filterPeople, readFilter, writeFilter, type DirectoryFilter } from '~/lib/directory'
import { EASE } from '~/lib/motion'
import { randomSeed, shuffle } from '~/lib/order'
import { setVisitOrder, useVisitOrder } from '~/lib/use-visit-order'
import { Chips } from './chips'
import { PersonCard } from './person-card'
import { SearchLine } from './search-line'

/** Only offers disciplines that somebody does, so no choice leads to an empty page. */
const offered = disciplines.filter((d) => people.some((p) => p.disciplines.some((x) => x.id === d.id)))

/** Everyone, in equal frames. Order comes from the visit, never from the data. */
export function Directory({ heading: Heading }: { heading: 'h1' | 'h2' }) {
  const { lang, t } = useLanguage()
  const m = t.people
  const order = useVisitOrder()
  const [filter, setFilter] = useState(emptyFilter)
  const [params, setParams] = useSearchParams()
  const grid = useRef<HTMLDivElement>(null)

  // Pages are built without a filter, so a shared address applies after the first render.
  const asked = useRef(params)
  useEffect(() => setFilter(readFilter(asked.current)), [])
  const update = (change: Partial<DirectoryFilter>) => {
    const next = { ...filter, ...change }
    measure()
    setFilter(next)
    setParams(writeFilter(next), { replace: true, preventScrollReset: true })
  }

  const shown = useMemo(() => new Set(filterPeople(order, filter)), [order, filter])

  // Frames that stay slide to their new place; frames that arrive rise in.
  const places = useRef<Map<Element, DOMRect> | null>(null)
  const measure = () => {
    places.current = new Map([...(grid.current?.children ?? [])].map((el) => [el, el.getBoundingClientRect()]))
  }
  useLayoutEffect(() => {
    const old = places.current
    places.current = null
    if (!old || calm.matches) return
    for (const el of grid.current?.children ?? []) {
      const a = old.get(el)
      const b = el.getBoundingClientRect()
      if (!a) {
        el.animate(
          [
            { opacity: 0, translate: '0 40px' },
            { opacity: 1, translate: '0 0' },
          ],
          { duration: 750, easing: EASE },
        )
      } else if (
        Math.min(Math.abs(a.top), Math.abs(b.top)) < innerHeight * 2 &&
        (a.left !== b.left || a.top !== b.top)
      ) {
        el.animate([{ translate: `${a.left - b.left}px ${a.top - b.top}px` }, { translate: '0 0' }], {
          duration: 850,
          easing: EASE,
        })
      }
    }
  }, [shown])

  // Only the people in view change places, so a filter keeps showing the same people.
  const stir = () => {
    const mixed = shuffle([...shown], randomSeed())
    setVisitOrder(order.map((p) => (shown.has(p) ? mixed.shift()! : p)))
  }

  return (
    <section className="people" id="people" aria-labelledby="people-title">
      <div className="top">
        <div>
          <Heading id="people-title">{m.title}</Heading>
          <p className="for-pointer">{m.pointer}</p>
          <p className="for-touch">{m.touch}</p>
        </div>
        <button type="button" className="pill" onClick={stir}>
          {m.stir}
        </button>
      </div>
      <form className="tools" role="search" onSubmit={(e) => e.preventDefault()}>
        <div>
          <p className="legend" aria-hidden="true">
            {m.filter}
          </p>
          <Chips
            name="discipline"
            label={m.filter}
            choices={[{ value: '', label: m.all }, ...offered.map((d) => ({ value: d.id, label: d.name[lang] }))]}
            value={filter.discipline}
            onChange={(discipline) => update({ discipline })}
          />
        </div>
        <label className="only">
          <input
            type="checkbox"
            checked={filter.verifiedOnly}
            onChange={(e) => update({ verifiedOnly: e.target.checked })}
          />
          <i />
          {m.verifiedOnly}
        </label>
        <SearchLine value={filter.query} onChange={(query) => update({ query })} />
      </form>
      <p className="tally" role="status">
        {shown.size > 0 && m.count(shown.size)}
      </p>
      <div className="grid" ref={grid} data-visit-order>
        {order.map(
          (person: Person, frame) => shown.has(person) && <PersonCard key={frame} person={person} turn={frame} />,
        )}
      </div>
      {shown.size === 0 && (
        <div className="none">
          <h3>{filter.query.trim() ? m.none : m.noneFilter}</h3>
          <p>{m.noneBody}</p>
          <button type="button" className="pill" onClick={() => update(emptyFilter)}>
            {m.reset}
          </button>
        </div>
      )}
    </section>
  )
}
