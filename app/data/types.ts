import type { MediaRef, Portrait } from '~/lib/media'

export type Lang = 'id' | 'en'

export interface Discipline {
  id: string
  name: Record<Lang, string>
  /** For the frames in the directory, where every line has to fit. */
  short?: Partial<Record<Lang, string>>
  /** Nobody can choose it any more. Pages and posts that have it keep it. */
  retired?: true
}

export interface PersonDiscipline {
  id: Discipline['id']
  verified: boolean
}

/**
 * A public contributor. There is deliberately no field for position,
 * seniority, post count, followers or Smiles: nothing here can rank people.
 */
export interface Person {
  username: string
  name: string
  /** Written by the person, in their own language. Never translated. */
  intro: string
  introLang: Lang
  disciplines: PersonDiscipline[]
  /**
   * The batch they joined with, 'home' for the people who look after the house, or 'friend' for those who used to.
   * One line on their frame, and a filter in the directory. Never sort, rank or group people by it.
   */
  batch: number | 'home' | 'friend'
  /** Where the two pictures of a real person are. Sample people don't have this. */
  portrait?: Portrait
}

/** What a person's own page needs. Their batch is only on their frame. */
export type PageOwner = Omit<Person, 'batch'>

/**
 * One piece of work. `status` decides whether anyone but its author can see it;
 * pages must read posts through `~/lib/portfolio`, never from the data directly.
 */
export interface Post {
  /** The last part of its address: /people/<author>/<id>. */
  id: string
  author: Person['username']
  /** At least one, in the order the author chose. None of them counts more than another. */
  disciplines: Discipline['id'][]
  status: 'draft' | 'published'
  /** At least one. The first is the picture on the wall. */
  media: [MediaRef, ...MediaRef[]]
  /** Written by the person, in their own language. Never translated. */
  caption: string
  lang: Lang
  client?: string
  gear: string[]
  software: string[]
  /** Only for sample posts. Real Smiles are asked for one post at a time, in `~/house/smiles`. Never add them up. */
  smiles?: number
}
