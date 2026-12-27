import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { disciplines, shortName } from '~/data/disciplines'
import { people } from '~/data/people'
import type { Person } from '~/data/types'
import { calm, windowHigh } from '~/garis/stage'
import { useLanguage } from '~/i18n'
import { batchesOf, emptyFilter, filterPeople, isFiltered, readFilter, writeFilter, type DirectoryFilter } from '~/lib/directory'
import { arrive, isAwake } from '~/lib/arrive'
import { lookAround, makeRoom } from '~/lib/crowd'
import { EASE } from '~/lib/motion'
import { randomSeed, shuffle } from '~/lib/order'
import { setVisitOrder, useVisitOrder } from '~/lib/use-visit-order'
import { Batches } from './batches'
import { Chips } from './chips'
import { Rows, Sign } from './icons'
import { PersonCard } from './person-card'
import { Rise } from './rise'
import { Roll } from './roll'
import { SearchLine } from './search-line'

/** Only offers disciplines that somebody does, so no choice leads to an empty page. */
const offered = disciplines.filter((d) => people.some((p) => p.disciplines.some((x) => x.id === d.id)))

/** With many of them, the same short names as on the cards keep them on one line. */
const brief = offered.length > 5

/** With everyone in the same batch, that choice would change nothing. */
const severalBatches = batchesOf(people).length > 1

/** While nobody has a checkmark, the choice would only hide everyone. */
const anyVerified = people.some((p) => p.disciplines.some((d) => d.verified))

/** Where everything was before the choice changed. */
interface Before {
  cards: Map<HTMLElement, DOMRect>
  grid: DOMRect
  nobody: HTMLElement | null
}

const inSight = (r: DOMRect) => r.bottom > -200 && r.top < windowHigh() + 200
const leaveBehind = (el: HTMLElement, to: Keyframe, duration: number) => {
  const leaving = el.animate([{ opacity: 1 }, { opacity: 0, ...to }], { duration, easing: EASE, fill: 'forwards' })
  const gone = () => el.remove()
  leaving.finished.then(gone, gone)
}

/** Everyone, in equal frames. Order comes from the visit, never from the data. */
export function Directory({ heading }: { heading: 'h1' | 'h2' }) {
  const { lang, t } = useLanguage()
  const m = t.people
  const order = useVisitOrder()
  const [params, setParams] = useSearchParams()
  // Pages are built without a filter, so a shared address applies after the
  // first render. Coming back from a person, the filter is there at once.
  const [filter, setFilter] = useState(() => (isAwake() ? readFilter(params) : emptyFilter))
  const asked = useRef(params)
  useEffect(() => setFilter(readFilter(asked.current)), [])

  const section = useRef<HTMLElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const before = useRef<Before | null>(null)
  const update = (change: Partial<DirectoryFilter>) => {
    makeRoom(null)
    const next = { ...filter, ...change }
    const box = grid.current!
    box.querySelectorAll('.going').forEach((el) => el.remove())
    before.current = {
      cards: new Map(
        [...(box.children as HTMLCollectionOf<HTMLElement>)].map((el) => [el, el.getBoundingClientRect()]),
      ),
      grid: box.getBoundingClientRect(),
      nobody: section.current!.querySelector<HTMLElement>('.none:not(.past)'),
    }
    setFilter(next)
    setParams(writeFilter(next), { replace: true, preventScrollReset: true })
  }

  const shown = useMemo(() => new Set(filterPeople(order, filter)), [order, filter])

  // The frames have all joined by now, and another choice brings other people near.
  useLayoutEffect(lookAround, [shown])

  // Frames that stay slide to their new place. Frames that leave fade where they
  // stood: React has let go of them by now, so they go back in as mere pictures.
  useLayoutEffect(() => {
    const old = before.current
    before.current = null
    const box = grid.current!
    if (!old || calm.matches) return
    // Everything is read before anything moves, or the browser measures the page again for each frame.
    const high = box.offsetHeight
    const now = [...(box.children as HTMLCollectionOf<HTMLElement>)].map(
      (el) => [el, el.getBoundingClientRect()] as const,
    )
    for (const [el, b] of now) {
      const a = old.cards.get(el)
      if (!a || (a.left === b.left && a.top === b.top) || !(inSight(a) || inSight(b))) continue
      el.animate([{ translate: `${a.left - b.left}px ${a.top - b.top}px` }, { translate: '0 0' }], {
        duration: 950,
        easing: EASE,
      })
    }
    old.cards.forEach((r, el) => {
      if (el.isConnected || !inSight(r)) return
      el.classList.remove('on')
      el.classList.add('going')
      el.inert = true
      Object.assign(el.style, {
        left: `${r.left - old.grid.left}px`,
        top: `${r.top - old.grid.top}px`,
        width: `${r.width}px`,
        height: `${r.height}px`,
      })
      box.append(el)
      leaveBehind(el, { scale: 0.93 }, 480)
    })
    if (Math.abs(high - old.grid.height) > 1) {
      box.animate([{ height: `${old.grid.height}px` }, { height: `${high}px` }], { duration: 950, easing: EASE })
    }
    if (old.nobody && !old.nobody.isConnected) {
      old.nobody.classList.add('past')
      old.nobody.inert = true
      box.after(old.nobody)
      leaveBehind(old.nobody, { translate: '0 -18px' }, 380)
    }
  }, [shown])

  // Only the people in view change places, so a filter keeps showing the same people.
  const [stirred, setStirred] = useState(0)
  const stir = () => {
    const mixed = shuffle([...shown], randomSeed())
    setVisitOrder(order.map((p) => (shown.has(p) ? mixed.shift()! : p)))
    setStirred((n) => n + 1)
  }

  const filtered = isFiltered(filter)
  const reset = () => {
    update(emptyFilter)
    // The button leaves, so the keyboard goes on from the first filter.
    section.current!.querySelector<HTMLElement>('.tools input')!.focus({ preventScroll: true })
  }

  return (
    <section className="people" id="people" aria-labelledby="people-title" ref={section}>
      <div className="top">
        <div>
          <Rise as={heading} id="people-title">
            {m.title}
          </Rise>
          <p className="up" data-filtered={filtered || undefined} data-nobody={!shown.size || undefined} ref={arrive}>
            <span className="tally" role="status">
              <Roll text={shown.size ? m.count(shown.size) : ''} />
            </span>{' '}
            {/* Takes the place of the hint, so nothing below it moves. */}
            <span className="undo">
              <button type="button" className="pill" onClick={reset}>
                <Sign of="again" />
                {m.clearAll}
              </button>
            </span>
            <span className="hint">
              <span className="for-pointer">{m.pointer}</span>
              <span className="for-touch">{m.touch}</span>
            </span>
          </p>
        </div>
        {people.length > 1 && (
          <button type="button" className="pill stir up" ref={arrive} onClick={stir}>
            <Rows stirred={stirred} />
            <span className="says">{m.stir}</span>
          </button>
        )}
      </div>
      <form className="tools" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="up" ref={arrive}>
          <Chips
            name="discipline"
            label={m.filter}
            choices={[{ value: '', label: m.all }, ...offered.map((d) => ({ value: d.id, label: brief ? shortName(d.id, lang) : d.name[lang] }))]}
            value={filter.discipline}
            onChange={(discipline) => update({ discipline })}
          />
        </div>
        {severalBatches && <Batches value={filter.batch} onChange={(batch) => update({ batch })} />}
        <div className="also">
          {anyVerified && (
            <label className="only up" ref={arrive}>
              <input
                type="checkbox"
                checked={filter.verifiedOnly}
                onChange={(e) => update({ verifiedOnly: e.target.checked })}
              />
              <i />
              {m.verifiedOnly}
            </label>
          )}
          <SearchLine value={filter.query} onChange={(query) => update({ query })} />
        </div>
      </form>
      <div className="crowd" ref={grid} data-visit-order>
        {order.map(
          (person: Person, frame) => shown.has(person) && (
            <PersonCard key={frame} person={person} turn={frame} level={heading === 'h1' ? 2 : 3} />
          ),
        )}
      </div>
      {shown.size === 0 && (
        <div className="none">
          <h3 aria-level={heading === 'h1' ? 2 : 3}>{filter.query.trim() ? m.none : m.noneFilter}</h3>
          <p>{m.noneBody}</p>
          <button type="button" className="pill" onClick={reset}>
            {m.reset}
          </button>
        </div>
      )}
    </section>
  )
}
