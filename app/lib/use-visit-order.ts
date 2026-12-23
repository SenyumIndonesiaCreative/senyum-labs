import { useLayoutEffect, useState } from 'react'
import { people } from '~/data/people'
import { shuffle, visitSeed } from './order'

let hydrated = false

/** The visit's shuffled list. The first render must match the built page. */
export function useVisitOrder() {
  const [list, setList] = useState(() => (hydrated ? shuffle(people, visitSeed()) : people))
  useLayoutEffect(() => {
    if (!hydrated) {
      hydrated = true
      setList(shuffle(people, visitSeed()))
    }
    document.documentElement.classList.remove('await-order')
  }, [])
  return list
}
