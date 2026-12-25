import { useCallback, useEffect, useState } from 'react'
import { isOpen } from '~/data/source'
import { ask } from '.'
import { builtAt, worksOf, type Work } from './posts'

/** After this long, a change that isn't online yet is late. */
const LATE = 15 * 60_000

/** Everything someone made, and whether visitors already see it. */
export function useWorks(me: string) {
  const [works, setWorks] = useState<Work[]>()
  const [lost, setLost] = useState(false)
  /** How many Smiles each post has. Only ever shown beside that post, never together. */
  const [smiles, setSmiles] = useState<ReadonlyMap<string, number>>(new Map())
  const [built, setBuilt] = useState<number>()

  const load = useCallback(async () => {
    // The work is there without them, so nobody waits for this.
    void ask('my_smiles').then(
      (rows) => setSmiles(new Map(rows.map((r) => [r.post, r.times]))),
      () => {},
    )
    try {
      const next = await worksOf(me)
      setWorks(next)
      setLost(false)
      return next
    } catch {
      setLost(true)
      return undefined
    }
  }, [me])
  useEffect(() => void load(), [load])

  const newest = Math.max(0, ...(works ?? []).filter((w) => w.published && !w.hidden).map((w) => Date.parse(w.changedAt)))
  const waits = isOpen && newest > (built ?? 0)
  // Looks now and then while something is on its way, and only while someone is looking.
  useEffect(() => {
    if (!waits) return
    let gone = false
    let timer: ReturnType<typeof setTimeout>
    const look = async () => {
      if (document.visibilityState === 'visible') await builtAt().then((at) => !gone && setBuilt(at), () => {})
      if (!gone) timer = setTimeout(() => void look(), 20_000)
    }
    void look()
    return () => {
      gone = true
      clearTimeout(timer)
    }
  }, [waits])

  /** Where a published post is on its way to visitors. */
  const wayOf = (w: Work): 'closed' | 'there' | 'coming' | 'late' => {
    if (!isOpen) return 'closed'
    const changed = Date.parse(w.changedAt)
    if (built !== undefined && changed <= built) return 'there'
    return Date.now() - changed > LATE ? 'late' : 'coming'
  }
  return { works, setWorks, smiles, lost, load, wayOf }
}
export type Works = ReturnType<typeof useWorks>
