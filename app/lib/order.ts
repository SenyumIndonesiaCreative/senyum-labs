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

const KEY = 'senyum-labs:visit'
let memorySeed: number | undefined

/** One seed per browser tab visit. Falls back to memory if storage is blocked. */
export function visitSeed(): number {
  if (memorySeed !== undefined) return memorySeed
  const fresh = Math.floor(Math.random() * 2 ** 32)
  try {
    const saved = sessionStorage.getItem(KEY)
    memorySeed = saved === null ? fresh : Number(saved) || fresh
    sessionStorage.setItem(KEY, String(memorySeed))
  } catch {
    memorySeed = fresh
  }
  return memorySeed
}
