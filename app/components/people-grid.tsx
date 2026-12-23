import { Link } from 'react-router'
import type { Person } from '~/data/types'
import { DisciplineList } from './discipline-list'
import { Portrait } from './portrait'

/** Every person gets the same card. Order comes from useVisitOrder, never from data. */
export function PeopleGrid({ people }: { people: Person[] }) {
  return (
    <ul
      data-visit-order
      className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-8 lg:gap-y-14"
    >
      {people.map((person) => (
        <li key={person.username} className="row-span-2 grid grid-rows-subgrid gap-y-3">
          <Link
            to={`/people/${person.username}`}
            className="person-link row-span-2 grid grid-rows-subgrid gap-y-4"
          >
            <div className="portrait-frame brackets">
              <Portrait person={person} />
            </div>
            <div className="flex flex-col">
              <h3 className="text-[1.25rem] leading-tight sm:text-[1.5rem]">{person.name}</h3>
              <p lang={person.introLang} className="mt-1.5 text-meta text-muted">
                {person.intro}
              </p>
              <DisciplineList items={person.disciplines} className="mt-3 text-meta" />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}
