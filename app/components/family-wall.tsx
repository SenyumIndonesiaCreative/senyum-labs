import { ShuffleIcon } from '@phosphor-icons/react/dist/csr/Shuffle'
import { useLayoutEffect, useRef } from 'react'
import { useLanguage } from '~/i18n'
import { reshuffle, useVisitOrder } from '~/lib/use-visit-order'
import { Figure } from './figure'

/** Everyone in equal frames, with a button that really shuffles the whole site. */
export function FamilyWall() {
  const { t } = useLanguage()
  const list = useVisitOrder()
  const wall = useRef<HTMLUListElement>(null)
  const before = useRef<Map<string, DOMRect> | null>(null)

  const frames = () => [...(wall.current?.children ?? [])] as HTMLElement[]

  const shuffleAll = () => {
    before.current = new Map(frames().map((el) => [el.dataset.key!, el.getBoundingClientRect()]))
    reshuffle()
  }

  // Each frame travels from its old place, so it is clear that people moved.
  useLayoutEffect(() => {
    const old = before.current
    before.current = null
    if (!old || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    frames().forEach((el, i) => {
      const from = old.get(el.dataset.key!)
      const to = el.getBoundingClientRect()
      if (!from) return
      el.animate(
        [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: 'none' }],
        { duration: 620, delay: i * 18, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' },
      )
    })
  }, [list])

  return (
    <>
      <ul ref={wall} data-visit-order aria-hidden="true" className="grid grid-cols-4 gap-2 sm:grid-cols-6 sm:gap-3 lg:grid-cols-4">
        {list.map((person) => (
          <li key={person.username} data-key={person.username} className="face face-white">
            <Figure name={person.name} />
          </li>
        ))}
      </ul>
      <button type="button" onClick={shuffleAll} className="button button-ink mt-6 self-start">
        <ShuffleIcon weight="bold" className="size-5" aria-hidden="true" />
        {t.house.front.action}
      </button>
    </>
  )
}
