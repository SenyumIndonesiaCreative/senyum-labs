import type { Discipline, Lang } from './types'

/** The list can grow. The directory only offers those that somebody does. */
export const disciplines: Discipline[] = [
  { id: 'photography', name: { id: 'Fotografi', en: 'Photography' }, short: { id: 'Foto', en: 'Photo' } },
  {
    id: 'video',
    name: { id: 'Videografi', en: 'Videography' },
    short: { id: 'Video', en: 'Video' },
  },
  {
    id: 'photo-editing',
    name: { id: 'Editing foto', en: 'Photo editing' },
    short: { id: 'Edit foto', en: 'Photo edit' },
  },
  {
    id: 'video-editing',
    name: { id: 'Editing video', en: 'Video editing' },
    short: { id: 'Edit video', en: 'Video edit' },
  },
  { id: 'graphic-design', name: { id: 'Desain grafis', en: 'Graphic design' }, short: { id: 'Desain', en: 'Design' } },
  {
    id: 'motion-graphics',
    name: { id: 'Motion graphics', en: 'Motion graphics' },
    short: { id: 'Motion', en: 'Motion' },
  },
  {
    id: 'digital-imaging',
    name: { id: 'Digital imaging', en: 'Digital imaging' },
    short: { id: 'Imaging', en: 'Imaging' },
  },
  { id: 'lighting', name: { id: 'Tata cahaya', en: 'Lighting' } },
  { id: 'aerial', name: { id: 'Aerial', en: 'Aerial' } },
  { id: 'copywriting', name: { id: 'Copywriting', en: 'Copywriting' } },
  { id: 'branding', name: { id: 'Branding', en: 'Branding' } },
  {
    id: 'creative-direction',
    name: { id: 'Creative direction', en: 'Creative direction' },
    short: { id: 'Direction', en: 'Direction' },
  },
  { id: 'sound', name: { id: 'Suara', en: 'Sound' } },
  { id: 'other', name: { id: 'Lainnya', en: 'Other' } },
]

const find = (id: string) => disciplines.find((d) => d.id === id)
export const disciplineName = (id: string, lang: Lang) => find(id)?.name[lang] ?? id
/** Everything a post is, in one line, in the order its author chose. */
export const disciplineNames = (ids: readonly string[], lang: Lang) => ids.map((id) => disciplineName(id, lang)).join(', ')
/**
 * What fits on a frame without covering the face: up to four, or the first three
 * and how many more there are. A person's own page has them all.
 */
export function onFrame<T>(all: readonly T[]): { first: readonly T[]; more: number } {
  const first = all.length > 4 ? all.slice(0, 3) : all
  return { first, more: all.length - first.length }
}
export const shortName = (id: string, lang: Lang) => find(id)?.short?.[lang] ?? disciplineName(id, lang)
