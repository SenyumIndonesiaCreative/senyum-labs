import type { MediaRef } from '~/lib/media'

export type Lang = 'id' | 'en'

export interface Discipline {
  id: string
  name: Record<Lang, string>
}

export interface PersonDiscipline {
  id: Discipline['id']
  verified: boolean
}

/**
 * A public contributor. There is deliberately no field for position,
 * seniority, post count, followers or Smiles: nothing here can rank people or
 * sort them into groups.
 */
export interface Person {
  username: string
  name: string
  /** Written by the person, in their own language. Never translated. */
  intro: string
  introLang: Lang
  disciplines: PersonDiscipline[]
  photo?: MediaRef
}
