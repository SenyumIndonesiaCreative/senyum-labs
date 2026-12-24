import type { Person } from '~/data/types'

export interface DirectoryFilter {
  query: string
  discipline: string
  /** A batch as written in the address: '7', or 'home'. Empty means everyone. */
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

/** The batches to choose from: the numbers from first to last, then the internal team. People are never sorted by this. */
export function batchesOf(list: readonly Person[]): Person['batch'][] {
  const place = (b: Person['batch']) => (b === 'home' ? Infinity : b)
  return [...new Set(list.map((p) => p.batch))].sort((a, b) => (place(a) < place(b) ? -1 : 1))
}

export function readFilter(params: URLSearchParams): DirectoryFilter {
  const batch = params.get('b') ?? ''
  return {
    query: params.get('q') ?? '',
    discipline: params.get('d') ?? '',
    batch: /^(home|[1-9]\d*)$/.test(batch) ? batch : '',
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
