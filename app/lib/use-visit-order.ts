import { useLayoutEffect, useState } from 'react'
import { people } from '~/data/people'
import type { Person } from '~/data/types'
import { newVisitSeed, shuffle, visitSeed } from './order'

let current: Person[] | undefined
const listeners = new Set<(list: Person[]) => void>()

/** The visit's shuffled list. The first render must match the built page. */
export function useVisitOrder() {
  const [list, setList] = useState<Person[]>(() => current ?? people)
  useLayoutEffect(() => {
    current ??= shuffle(people, visitSeed())
    setList(current)
    listeners.add(setList)
    document.documentElement.classList.remove('await-order')
    return () => void listeners.delete(setList)
  }, [])
  return list
}

/** Shuffles everyone again, everywhere on the page. */
export function reshuffle() {
  current = shuffle(people, newVisitSeed())
  listeners.forEach((set) => set(current!))
}
