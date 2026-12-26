/** The lists that reviewers and admins keep tidy: disciplines, and how gear, software and clients are written. */
import { learn } from '~/data/disciplines'
import { disciplineFrom } from '~/data/rows'
import type { Discipline } from '~/data/types'
import { ask, check, house } from '.'

/** Reads the disciplines again, for the whole page. */
export async function readDisciplines(): Promise<Discipline[]> {
  const { data, error } = await house().from('disciplines').select('*').order('place').order('id')
  check(error)
  const list = data!.map(disciplineFrom)
  learn(list)
  return list
}

export const KINDS = ['gear', 'software', 'client'] as const
export type Kind = (typeof KINDS)[number]

/** One spelling of a name, as it is on the wall. */
export interface Spelling {
  name: string
  /** Whether people are offered it while they write. Clients never are. */
  suggested: boolean
  /** Only published posts. Nobody is told about someone else's drafts. */
  posts: string[]
}
/** By letter, so two spellings of one thing are near each other. */
export const spellingsOf = (kind: Kind): Promise<Spelling[]> => ask('names_in_use', { in_kind: kind })

/** How many posts get another name. A post with two of the spellings counts once. */
export const willChange = (picked: readonly Spelling[], into: string) =>
  new Set(picked.filter((s) => s.name !== into).flatMap((s) => s.posts)).size
/** The spelling that most posts have already. */
export const mostUsed = (picked: readonly Spelling[]) =>
  picked.reduce<Spelling | undefined>((most, s) => (most && most.posts.length >= s.posts.length ? most : s), undefined)

/** One line of what was tidied. */
export interface Tidied {
  id: number
  at: string
  actor: string | null
  kind: Kind | 'discipline'
  what: 'added' | 'renamed' | 'stopped' | 'offered' | 'joined' | 'not suggested' | 'suggested'
  /** For a discipline, the English name and then the Indonesian one. For the others, the spellings. */
  before: string[]
  after: string[]
}
/** The newest first. */
export async function whatWasTidied(): Promise<Tidied[]> {
  const { data, error } = await house().from('tidied').select('*').order('id', { ascending: false }).limit(200)
  check(error)
  return data as Tidied[]
}
