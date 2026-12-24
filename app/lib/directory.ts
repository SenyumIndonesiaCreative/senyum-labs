import type { Person } from '~/data/types'

export interface DirectoryFilter {
  query: string
  discipline: string
  /** A batch as written in the address: '7', 'home' or 'friend'. Empty means everyone. */
  batch: string
  verifiedOnly: boolean
}

export const emptyFilter: DirectoryFilter = {
  query: '',
  discipline: '',
  batch: '',
  verifiedOnly: false,
}

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()

/** Whether every word of the search is somewhere in the name. */
export function isNamed(name: string, query: string): boolean {
  const it = fold(name)
  return fold(query)
    .split(/\s+/)
    .every((w) => it.includes(w))
}

/** Narrows the list and keeps its order. It never sorts. */
export function filterPeople(list: readonly Person[], f: DirectoryFilter): Person[] {
  return list.filter((p) => {
    if (!isNamed(p.name, f.query)) return false
    if (f.batch && String(p.batch) !== f.batch) return false
    if (!f.discipline && !f.verifiedOnly) return true
    return p.disciplines.some(
      (d) => (!f.discipline || d.id === f.discipline) && (!f.verifiedOnly || d.verified),
    )
  })
}

/** The choices in the batch row: the numbers from first to last, then the two names. People are never sorted by this. */
export function batchesOf(list: readonly Person[]): Person['batch'][] {
  const all = new Set(list.map((p) => p.batch))
  const numbers = [...all].filter((b) => typeof b === 'number').sort((a, b) => a - b)
  return [...numbers, ...(['home', 'friend'] as const).filter((b) => all.has(b))]
}

export function readFilter(params: URLSearchParams): DirectoryFilter {
  const batch = params.get('b') ?? ''
  return {
    query: params.get('q') ?? '',
    discipline: params.get('d') ?? '',
    batch: /^(home|friend|[1-9]\d*)$/.test(batch) ? batch : '',
    verifiedOnly: params.get('v') === '1',
  }
}

export function writeFilter(f: DirectoryFilter): URLSearchParams {
  const p = new URLSearchParams()
  if (f.query) p.set('q', f.query)
  if (f.discipline) p.set('d', f.discipline)
  if (f.batch) p.set('b', f.batch)
  if (f.verifiedOnly) p.set('v', '1')
  return p
}

export const isFiltered = (f: DirectoryFilter) =>
  Boolean(f.query.trim() || f.discipline || f.batch || f.verifiedOnly)
