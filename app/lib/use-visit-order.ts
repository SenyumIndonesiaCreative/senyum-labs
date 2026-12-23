import { useLayoutEffect, useState } from 'react'
import { people } from '~/data/people'
import type { Person } from '~/data/types'
import { shuffle, visitSeed } from './order'

let current: Person[] | undefined
const listeners = new Set<(list: Person[]) => void>()

/** The visit's order, for code that only runs in the browser. */
export const visitOrder = () => (current ??= shuffle(people, visitSeed()))

/** The visit's shuffled list. The first render must match the built page. */
export function useVisitOrder() {
  const [list, setList] = useState<Person[]>(() => current ?? people)
  useLayoutEffect(() => {
    setList(visitOrder())
    listeners.add(setList)
    document.documentElement.classList.remove('await-order')
    return () => void listeners.delete(setList)
  }, [])
  return list
}

/** Keeps a new order for the rest of the visit, after someone stirred it. */
export function setVisitOrder(list: Person[]) {
  current = list
  listeners.forEach((set) => set(list))
}
