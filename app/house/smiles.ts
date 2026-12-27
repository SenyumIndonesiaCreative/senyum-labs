/**
 * Smiles, one post at a time. Visitors need no account, so this asks the
 * database without the client that people with an account use: opening a post
 * then costs one small question. The database decides what counts.
 */
import { useCallback, useEffect, useSyncExternalStore } from 'react'
import type { Post } from '~/data/types'
import { PROJECT, PUBLIC_KEY, SESSION } from './address'

const URL = import.meta.env.VITE_SUPABASE_URL ?? PROJECT
const KEY = import.meta.env.VITE_SUPABASE_KEY ?? PUBLIC_KEY
const VISITOR = 'senyum-labs:visitor'
const EVERY = 15_000

/** What the database says about one post, for whoever asks. */
export interface Answer {
  times: number
  given: boolean
  /** It is their own post, so they can't Smile at it. */
  own: boolean
}
export interface Smiles extends Partial<Answer> {
  given: boolean
  /** `many` is too many from one place, `away` is no answer. */
  trouble?: 'many' | 'away'
  /** Visitors can't see this post any more. */
  gone?: true
}

// ---------- Asking ----------

const recall = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
let code: string | undefined
/** The random code a visitor is known by. It is only made once they give a Smile. */
function visitor(make: boolean) {
  code ??= recall(VISITOR) ?? undefined
  if (!code && make) {
    code = crypto.randomUUID()
    try {
      localStorage.setItem(VISITOR, code)
    } catch {
      // The Smile counts, but this browser won't remember it.
    }
  }
  return code
}
function forget() {
  code = undefined
  try {
    localStorage.removeItem(VISITOR)
  } catch {
    // There was nothing to remember it with.
  }
}

const hasSession = () => recall(SESSION) !== null
/** The proof of who is signed in. Only someone with an account needs the code for that. */
const pass = async () =>
  hasSession() ? (await (await import('.')).house().auth.getSession()).data.session?.access_token : undefined

async function call<T>(what: 'smiles_at' | 'smile_at' | 'keep_smiles', words: object, token?: string): Promise<T> {
  const answer = await fetch(`${URL}/rest/v1/rpc/${what}`, {
    method: 'POST',
    headers: { apikey: KEY, 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: JSON.stringify(words),
    signal: AbortSignal.timeout(10_000),
  })
  const body = await answer.text()
  if (!answer.ok) throw new Error((JSON.parse(body) as { message?: string }).message)
  return (body ? JSON.parse(body) : undefined) as T
}

/** Asks how things stand, or, with `wanted`, gives a Smile or takes it back. */
export type Ask = (wanted?: boolean) => Promise<Answer>

const askHouse =
  ({ author, id }: Pick<Post, 'author' | 'id'>): Ask =>
  async (wanted) => {
    const token = await pass()
    // Smiles from before they signed in move to their account.
    const before = token && visitor(false)
    if (before) await call('keep_smiles', { in_visitor: before }, token).then(forget, () => {})
    const words = { in_author: author, in_address: id, ...(!token && { in_visitor: visitor(!!wanted) }) }
    return wanted === undefined
      ? call<Answer>('smiles_at', words, token)
      : call<Answer>('smile_at', { ...words, wanted }, token)
  }

/** Sample posts are made up, and so are their Smiles. */
function askSample(times: number): Ask {
  let given = false
  return async (wanted = given) => ({ times: times + Number((given = wanted)), given, own: false })
}

// ---------- One post ----------

/**
 * Shows a Smile at once and saves it behind the scenes. Whoever taps quickly
 * gets what they wanted last, and an answer that comes late never undoes a tap.
 */
export class Counter {
  now: Smiles = { given: false }
  private known: Smiles = this.now
  private saving = false
  private turn = 0
  private heard = new Set<() => void>()

  constructor(private readonly ask: Ask) {}

  follow = (hear: () => void) => {
    this.heard.add(hear)
    return () => void this.heard.delete(hear)
  }
  private show(next: Smiles) {
    this.now = next
    this.heard.forEach((hear) => hear())
  }
  private fail(e: unknown, tapped: boolean) {
    const why = e instanceof Error ? e.message : ''
    if (why === 'post_gone') this.known = { given: false, gone: true }
    if (why === 'own_post') this.known = { ...this.known, given: false, own: true }
    // Nobody has to hear about it when they only looked.
    const quiet = !tapped || why === 'post_gone' || why === 'own_post'
    this.show(quiet ? this.known : { ...this.known, trouble: why === 'many_smiles' ? 'many' : 'away' })
  }

  async look() {
    if (this.saving) return
    const turn = ++this.turn
    try {
      const answer = await this.ask()
      if (turn !== this.turn) return
      this.known = answer
      this.show({ ...answer, trouble: this.now.trouble })
    } catch (e) {
      if (turn === this.turn) this.fail(e, false)
    }
  }

  async tap() {
    if (this.now.own || this.now.gone) return
    const given = !this.now.given
    const { times } = this.now
    this.turn++
    this.show({ ...this.now, trouble: undefined, given, times: times === undefined ? times : Math.max(0, times + (given ? 1 : -1)) })
    if (this.saving) return
    this.saving = true
    try {
      let wanted: boolean
      do {
        wanted = this.now.given
        this.known = await this.ask(wanted)
      } while (wanted !== this.now.given)
      this.show(this.known)
    } catch (e) {
      this.fail(e, true)
    } finally {
      this.saving = false
    }
  }

  /**
   * For two taps on a picture, which only ever give. Says whether a smile may show:
   * also when there was one already, but never on someone's own post.
   */
  give(): boolean {
    if (this.now.own || this.now.gone) return false
    if (!this.now.given) void this.tap()
    return true
  }

  settle() {
    if (this.now.trouble) this.show({ ...this.now, trouble: undefined })
  }
}

const counters = new Map<string, Counter>()
function counterFor(post: Post) {
  const key = `${post.author}/${post.id}`
  let it = counters.get(key)
  if (!it) counters.set(key, (it = new Counter(post.smiles === undefined ? askHouse(post) : askSample(post.smiles))))
  return it
}

/** Gives a Smile without the button, and never takes one back. */
export const giveSmile = (post: Post) => counterFor(post).give()

/** The Smiles of the post that is open. They are looked at again while someone is watching. */
export function useSmiles(post: Post) {
  const it = counterFor(post)
  const now = useSyncExternalStore(
    it.follow,
    () => it.now,
    () => it.now,
  )
  useEffect(() => {
    const look = () => {
      if (document.visibilityState === 'visible') void it.look()
    }
    look()
    const timer = setInterval(look, EVERY)
    document.addEventListener('visibilitychange', look)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }, [it])
  useEffect(() => {
    if (!now.trouble) return
    const timer = setTimeout(() => it.settle(), 6000)
    return () => clearTimeout(timer)
  }, [it, now])
  return {
    ...now,
    /** Someone with an account may be looking at their own post, so they wait for the answer. */
    waits: now.times === undefined && !now.trouble && hasSession(),
    tap: useCallback(() => void it.tap(), [it]),
  }
}
