import type { Person } from '~/data/types'

export interface DirectoryFilter {
  query: string
  discipline: string
  verifiedOnly: boolean
  group: string
}

export const emptyFilter: DirectoryFilter = {
  query: '',
  discipline: '',
  verifiedOnly: false,
  group: '',
}

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()

/** Narrows the list and keeps its order. It never sorts. */
export function filterPeople(list: readonly Person[], f: DirectoryFilter): Person[] {
  const words = fold(f.query).split(/\s+/).filter(Boolean)
  return list.filter((p) => {
    const name = fold(p.name)
    if (!words.every((w) => name.includes(w))) return false
    if (f.group && p.group !== f.group) return false
    if (!f.discipline && !f.verifiedOnly) return true
    return p.disciplines.some(
      (d) => (!f.discipline || d.id === f.discipline) && (!f.verifiedOnly || d.verified),
    )
  })
}

export function readFilter(params: URLSearchParams): DirectoryFilter {
  return {
    query: params.get('q') ?? '',
    discipline: params.get('d') ?? '',
    verifiedOnly: params.get('v') === '1',
    group: params.get('g') ?? '',
  }
}

export function writeFilter(f: DirectoryFilter): URLSearchParams {
  const p = new URLSearchParams()
  if (f.query) p.set('q', f.query)
  if (f.discipline) p.set('d', f.discipline)
  if (f.verifiedOnly) p.set('v', '1')
  if (f.group) p.set('g', f.group)
  return p
}

export const isFiltered = (f: DirectoryFilter) =>
  Boolean(f.query.trim() || f.discipline || f.verifiedOnly || f.group)
