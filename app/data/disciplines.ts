import type { Discipline } from './types'

/** The list can grow. The directory only offers those that somebody does. */
export const disciplines: Discipline[] = [
  { id: 'photography', name: { id: 'Fotografi', en: 'Photography' } },
  { id: 'video', name: { id: 'Video', en: 'Video' } },
  { id: 'graphic-design', name: { id: 'Desain grafis', en: 'Graphic design' } },
  { id: 'motion-graphics', name: { id: 'Motion graphics', en: 'Motion graphics' } },
  { id: 'sound', name: { id: 'Suara', en: 'Sound' } },
  { id: 'other', name: { id: 'Lainnya', en: 'Other' } },
]

export const disciplineName = (id: string, lang: 'id' | 'en') =>
  disciplines.find((d) => d.id === id)?.name[lang] ?? id
