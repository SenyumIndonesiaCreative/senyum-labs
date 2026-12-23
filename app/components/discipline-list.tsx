import { disciplines } from '~/data/disciplines'
import type { PersonDiscipline } from '~/data/types'
import { useLanguage } from '~/i18n'
import { VerifiedIcon } from './verified'

export function DisciplineList({ items, className = '' }: { items: PersonDiscipline[]; className?: string }) {
  const { lang, t } = useLanguage()
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-0.5 ${className}`}>
      {items.map((item) => (
        <li key={item.id} className="whitespace-nowrap">
          {disciplines.find((d) => d.id === item.id)?.name[lang] ?? item.id}
          {item.verified && (
            <>
              {' '}
              <VerifiedIcon />
              <span className="sr-only"> ({t.people.verified})</span>
            </>
          )}
        </li>
      ))}
    </ul>
  )
}
