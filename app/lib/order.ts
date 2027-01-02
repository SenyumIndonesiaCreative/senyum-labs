/**
 * Equal visibility: the directory is shuffled once per visit and keeps that
 * order while the person browses. Alphabetical order would put the same names
 * first forever, and any other sort would be a ranking.
 */
export function shuffle<T>(items: readonly T[], seed: number): T[] {
  const out = [...items]
  let state = seed >>> 0
  const random = () => {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

const byName = new Intl.Collator('id', { sensitivity: 'base', numeric: true })
const settled = (status: string) => status === 'approved' || status === 'offline'

/**
 * Only for the list on /door, which visitors never see (DPT, 2027-01-02): whoever
 * has no approved page yet is on top, and both parts run from A to Z. Someone
 * without a name yet closes their part.
 */
export function doorOrder<T extends { name: string | null; status: string }>(people: readonly T[]): T[] {
  return [...people].sort(
    (a, b) =>
      Number(settled(a.status)) - Number(settled(b.status)) ||
      Number(!a.name) - Number(!b.name) ||
      byName.compare(a.name ?? '', b.name ?? ''),
  )
}

const KEY = 'senyum-labs:visit'
let memorySeed: number | undefined

export const randomSeed = () => Math.floor(Math.random() * 2 ** 32)

/** One seed per browser tab visit. Falls back to memory if storage is blocked. */
export function visitSeed(): number {
  if (memorySeed !== undefined) return memorySeed
  try {
    const saved = Number(sessionStorage.getItem(KEY))
    if (saved) return (memorySeed = saved)
  } catch {
    // Storage is blocked: the order lasts until the page is reloaded.
  }
  memorySeed = randomSeed()
  try {
    sessionStorage.setItem(KEY, String(memorySeed))
  } catch {
    // As above.
  }
  return memorySeed
}
