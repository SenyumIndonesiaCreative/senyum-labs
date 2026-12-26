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
/** What someone's frame has to know about a discipline to choose which ones it names. */
interface OnFrame {
  id: string
  verified: boolean
}
/**
 * What fits on a frame without covering the face: up to four, or the first three
 * and how many more there are. The ones with a checkmark come first, and then the
 * ones with the most of this person's own posts. It only chooses among one person's
 * disciplines: people are never compared, and nothing shows the number. A person's
 * own page has them all.
 */
export function onFrame<T extends OnFrame>(
  all: readonly T[],
  published: readonly { disciplines: readonly string[] }[],
): { first: readonly T[]; more: number } {
  const posts = (d: T) => published.filter((p) => p.disciplines.includes(d.id)).length
  // Whatever is equal stays in the order this person chose.
  const sorted = all.toSorted((a, b) => Number(b.verified) - Number(a.verified) || posts(b) - posts(a))
  const first = sorted.length > 4 ? sorted.slice(0, 3) : sorted
  return { first, more: all.length - first.length }
}
export const shortName = (id: string, lang: Lang) => find(id)?.short?.[lang] ?? disciplineName(id, lang)
