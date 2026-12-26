import { disciplines as known } from '~/data/source'
import type { Discipline, Lang } from './types'

/**
 * Every discipline there is, also those that nobody can choose any more. Pages are built with the
 * list as it was then. On /join and /door it is read again, because someone may just have changed it.
 */
export let disciplines: readonly Discipline[] = known
export const learn = (list: readonly Discipline[]) => {
  disciplines = list
}

/** What can be chosen: whatever is still offered, and what someone already has. */
export const onOffer = (chosen: readonly string[] = []) =>
  disciplines.filter((d) => !d.retired || chosen.includes(d.id))

const find = (id: string) => disciplines.find((d) => d.id === id)
export const disciplineName = (id: string, lang: Lang) => find(id)?.name[lang] ?? id
/** Everything a post is, in one line, in the order its author chose. */
export const disciplineNames = (ids: readonly string[], lang: Lang) => ids.map((id) => disciplineName(id, lang)).join(', ')
/**
 * What fits on a frame without covering the face: up to four, or the first three
 * and how many more there are. The ones with a checkmark come first, so none hides
 * behind that number while there is room. It never changes anyone's place among
 * the others. A person's own page has them all.
 */
export function onFrame<T>(all: readonly T[], checked: (it: T) => boolean): { first: readonly T[]; more: number } {
  const sorted = [...all.filter(checked), ...all.filter((it) => !checked(it))]
  const first = sorted.length > 4 ? sorted.slice(0, 3) : sorted
  return { first, more: all.length - first.length }
}
export const shortName = (id: string, lang: Lang) => find(id)?.short?.[lang] ?? disciplineName(id, lang)
