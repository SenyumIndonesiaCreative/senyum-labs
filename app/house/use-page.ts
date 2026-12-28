import { useEffect, useRef, useState } from 'react'
import { tidyName } from '~/lib/names'
import { save, problemOf, type Member, type Problem, type Words } from '.'

const only = ({ username, name, intro, introLang, disciplines }: Member): Words => ({
  username,
  name,
  intro,
  introLang,
  disciplines,
})
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export const isAddress = (s: string) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length >= 3 && s.length <= 30
/** Turns what someone types into an address while they type it. */
export const toAddress = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, 30)

export type Saving = 'rest' | 'saving' | 'saved' | 'failed'

/**
 * What someone writes about themselves. Until the page is sent in, it saves
 * itself. After that every change is seen by others, so it waits for `flush`.
 */
export function usePage(me: Member, setMe: (me: Member) => void) {
  const itself = me.status === 'draft' || me.status === 'returned'
  const [words, setWords] = useState<Words>(() => ({
    ...only(me),
    // Google already told us a name, so there is an address to begin with.
    username: me.username ?? (toAddress(me.name ?? '').replace(/-$/, '') || null),
  }))
  const [saving, setSaving] = useState<Saving>('rest')
  const [problem, setProblem] = useState<Problem>()
  const now = useRef({ me, words })
  now.current.me = me
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const busy = useRef<Promise<boolean>>(Promise.resolve(true))

  /** Only what changed, and only what the database can take. */
  const changes = () => {
    const { me, words } = now.current
    const before = only(me)
    const next: Partial<Words> = {}
    const tidy: Words = {
      ...words,
      name: tidyName(words.name ?? '') || null,
      intro: words.intro?.trim() || null,
      username: words.username || null,
    }
    for (const key of Object.keys(before) as (keyof Words)[]) {
      if (!same(before[key], tidy[key])) Object.assign(next, { [key]: tidy[key] })
    }
    if (next.username && !isAddress(next.username)) delete next.username
    return next
  }

  /** Saves what is left to save. Answers whether everything is safe now. */
  const flush = (): Promise<boolean> => {
    clearTimeout(timer.current)
    const run = async () => {
      const next = changes()
      if (!Object.keys(next).length) return true
      setSaving('saving')
      try {
        const saved = await save(now.current.me.id, next)
        now.current.me = saved
        setMe(saved)
        setSaving('saved')
        setProblem(undefined)
        return true
      } catch (e) {
        const what = problemOf(e)
        // The rest can still be saved when only the address is taken.
        if (what === 'taken' && Object.keys(next).length > 1) {
          delete next.username
          await save(now.current.me.id, next).then((saved) => setMe((now.current.me = saved)), () => {})
        }
        setProblem(what)
        setSaving('failed')
        return false
      }
    }
    return (busy.current = busy.current.then(run))
  }

  const write = (next: Partial<Words>) => {
    now.current.words = { ...now.current.words, ...next }
    setWords(now.current.words)
    if (next.username !== undefined) setProblem(undefined)
    if (!itself) return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void flush(), 800)
  }
  const undo = () => {
    now.current.words = only(now.current.me)
    setWords(now.current.words)
    setProblem(undefined)
    setSaving('rest')
  }

  // Whoever leaves in the middle of a sentence still finds it here next time.
  const last = useRef<() => void>(undefined)
  last.current = () => {
    if (itself && timer.current) void flush()
  }
  useEffect(() => {
    const leave = () => document.visibilityState === 'hidden' && last.current!()
    document.addEventListener('visibilitychange', leave)
    return () => {
      document.removeEventListener('visibilitychange', leave)
      last.current!()
    }
  }, [])

  return { words, write, flush, undo, saving, problem }
}
export type PageDraft = ReturnType<typeof usePage>
