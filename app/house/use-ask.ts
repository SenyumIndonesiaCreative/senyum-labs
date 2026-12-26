import { useState } from 'react'
import { problemOf, type Problem } from '.'

/** Does one thing at a time and says what went wrong. */
export function useAsk(done: () => Promise<unknown>) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem>()
  const run = async (what: () => Promise<unknown>) => {
    setBusy(true)
    setProblem(undefined)
    try {
      await what()
      await done()
    } catch (e) {
      setProblem(problemOf(e))
    }
    setBusy(false)
  }
  return { busy, problem, run }
}
