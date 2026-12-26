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
