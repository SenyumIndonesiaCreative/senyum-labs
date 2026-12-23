import type { MediaRef } from '~/lib/media'

export type Lang = 'id' | 'en'

export interface Discipline {
  id: string
  name: Record<Lang, string>
}

export interface ContributorGroup {
  id: string
  name: Record<Lang, string>
}

export interface PersonDiscipline {
  id: Discipline['id']
  verified: boolean
}

/**
 * A public contributor. There is deliberately no field for seniority, post
 * count, followers or Smiles: nothing here can be used to rank people.
 */
export interface Person {
  username: string
  name: string
  /** Written by the person, in their own language. Never translated. */
  intro: string
  introLang: Lang
  disciplines: PersonDiscipline[]
  /** Used only as a directory filter. */
  group: ContributorGroup['id']
  photo?: MediaRef
}
