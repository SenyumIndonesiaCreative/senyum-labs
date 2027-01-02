/**
 * Everything the site asks of the database, in one place. What a person may do
 * is decided by the database itself (supabase/migrations). Nothing here protects
 * anything, so a mistake in this file can hide a button but never open a door.
 */
import { createClient, type PostgrestError, type SupabaseClient } from '@supabase/supabase-js'
import { batchFrom } from '~/data/rows'
import type { Lang, PageOwner, Person } from '~/data/types'
import { drive, type MediaRef, type Portrait } from '~/lib/media'
import type { Finished } from '~/portrait'
import { PROJECT, PUBLIC_KEY, SESSION } from './address'
import type { Database } from './database'
import { sessionChanged } from './session'

const URL = import.meta.env.VITE_SUPABASE_URL ?? PROJECT
const KEY = import.meta.env.VITE_SUPABASE_KEY ?? PUBLIC_KEY

export type Status = 'draft' | 'waiting' | 'returned' | 'approved' | 'offline'
export type Role = 'contributor' | 'reviewer' | 'admin'

/** Someone with an account: their page, which may not be finished, and what only the house knows. */
export interface Member {
  id: string
  username: string | null
  name: string | null
  intro: string | null
  introLang: Lang
  disciplines: string[]
  /** The folder their portrait is in. */
  portrait: string | null
  batch: Person['batch'] | null
  status: Status
  role: Role
  lang: Lang
  /** What to change, from whoever sent the page back. */
  note: string | null
  /** The name that was turned down at the door, until the page is approved. */
  refusedName: string | null
  /** The disciplines with a checkmark, which visitors see. */
  checkmarks: string[]
  /** The latest question for each discipline, and its answer. Only for them and for the house. */
  requests: CheckmarkRequest[]
  /** Where a reviewer may give checkmarks. Empty for admins, who look after everything. */
  looksAfter: string[]
  /** What the house gave them to keep, the newest first. Visitors never hear about it. */
  certificates: Certificate[]
}
/** A finished file in Google Drive. Only its owner, reviewers and admins get to know it. */
export interface Certificate {
  id: string
  media: MediaRef
  givenAt: string
}
export interface CheckmarkRequest {
  discipline: string
  state: 'asked' | 'given' | 'not yet' | 'taken back'
  /** From whoever looked. Nobody is told who that was, except reviewers and admins, in the history. */
  note: string | null
}
/** What people write themselves. */
export type Words = Pick<Member, 'username' | 'name' | 'intro' | 'introLang' | 'disciplines'>

export type Problem =
  | 'taken'
  | 'username_fixed'
  | 'not_now'
  | 'not_allowed'
  | 'not_yourself'
  | 'admins_only'
  | 'last_admin'
  | 'portraits_first'
  | 'unfit'
  | 'slow_down'
  | 'google_busy'
  | 'google_not_ready'
  | 'files_missing'
  | 'file_closed'
  | 'picture_missing'
  | 'discipline_missing'
  | 'kit_missing'
  | 'too_long'
  | 'too_many'
  | 'not_approved'
  | 'work_missing'
  | 'not_yours'
  | 'not_offered'
  | 'name_missing'
  | 'name_taken'
  | 'name_refused'
  | 'last_one'
  | 'certificate_unfit'
  | 'certificate_closed'
  | 'certificate_used'
  | 'away'
  | 'unknown'

export class HouseError extends Error {
  constructor(readonly problem: Problem) {
    super(problem)
  }
}
export const problemOf = (e: unknown): Problem => (e instanceof HouseError ? e.problem : 'unknown')

const named = new Set<string>([
  'username_fixed',
  'not_now',
  'not_allowed',
  'not_yourself',
  'admins_only',
  'last_admin',
  'portraits_first',
  'unfit',
  'slow_down',
  'google_busy',
  'google_not_ready',
  'files_missing',
  'file_closed',
  'picture_missing',
  'discipline_missing',
  'kit_missing',
  'too_long',
  'too_many',
  'not_approved',
  'work_missing',
  'not_yours',
  'not_offered',
  'name_missing',
  'name_taken',
  'name_refused',
  'last_one',
  'certificate_unfit',
  'certificate_closed',
  'certificate_used',
] satisfies Problem[])

export function check(error: PostgrestError | { message: string } | null) {
  if (!error) return
  if (named.has(error.message)) throw new HouseError(error.message as Problem)
  if ('code' in error && error.code === '23505') throw new HouseError('taken')
  if (!navigator.onLine || /fetch|network|load failed/i.test(error.message)) throw new HouseError('away')
  console.error(error)
  throw new HouseError('unknown')
}

let client: SupabaseClient<Database> | undefined
/** Only ever made in the browser, and only on the pages that need it. */
export function house() {
  if (!client) {
    client = createClient<Database>(URL, KEY, {
      auth: { storageKey: SESSION, detectSessionInUrl: false },
    })
    client.auth.onAuthStateChange(sessionChanged)
  }
  return client
}

const EVERYTHING = '*, members(*, looks_after(discipline)), checkmarks(discipline), checkmark_requests(*), certificates(*)'
type Tables = Database['public']['Tables']
type Row = Tables['profiles']['Row'] & {
  members: (Tables['members']['Row'] & { looks_after: { discipline: string }[] }) | null
  checkmarks: { discipline: string }[]
  checkmark_requests: Tables['checkmark_requests']['Row'][]
  certificates: Tables['certificates']['Row'][]
}
const read = ({ members: m, checkmarks, checkmark_requests: requests, certificates, ...p }: Row): Member => ({
  id: p.id,
  username: p.username,
  name: p.name,
  intro: p.intro,
  introLang: p.intro_lang as Lang,
  disciplines: p.disciplines,
  portrait: p.portrait,
  batch: p.batch === null ? null : batchFrom(p.batch),
  status: p.status as Status,
  role: (m?.role ?? 'contributor') as Role,
  lang: (m?.lang ?? 'en') as Lang,
  note: m?.note ?? null,
  refusedName: m?.refused_name ?? null,
  checkmarks: checkmarks.map((c) => c.discipline),
  requests: requests.map((r) => ({
    discipline: r.discipline,
    state: r.state as CheckmarkRequest['state'],
    note: r.note,
  })),
  looksAfter: m?.looks_after.map((l) => l.discipline) ?? [],
  certificates: certificates
    .map((c) => ({
      id: c.id,
      media: {
        provider: drive.id,
        fileId: c.file,
        originalUrl: c.original_url,
        type: c.kind as MediaRef['type'],
        ...(c.resource_key && { resourceKey: c.resource_key }),
      },
      givenAt: c.given_at,
    }))
    .sort((a, b) => b.givenAt.localeCompare(a.givenAt)),
})

export async function member(id: string): Promise<Member> {
  const { data, error } = await house().from('profiles').select(EVERYTHING).eq('id', id).single()
  check(error)
  return read(data as Row)
}

/** For reviewers and admins. Anyone else only gets themselves. The order means nothing: see `~/lib/order`. */
export async function everyone(): Promise<Member[]> {
  const { data, error } = await house().from('profiles').select(EVERYTHING).order('id')
  check(error)
  return (data as Row[]).map(read)
}

/** Whether someone may decide about a checkmark. The database asks the same. */
export const mayDecide = (me: Member, who: Member, discipline: string) =>
  me.role === 'admin' || (me.role === 'reviewer' && who.id !== me.id && me.looksAfter.includes(discipline))

/** One line of what was decided about someone. */
export interface Happened {
  id: number
  at: string
  what: string
  discipline: string | null
  detail: string | null
  /** Whoever did it. Nobody, when their account is gone. */
  actor: string | null
}
/** What happened to one person, the newest first. Only reviewers and admins get an answer. */
export async function historyOf(person: string): Promise<Happened[]> {
  const { data, error } = await house()
    .from('events')
    .select('id, at, what, discipline, detail, actor')
    .eq('person', person)
    .order('id', { ascending: false })
    .limit(200)
  check(error)
  return data!
}

export async function save(id: string, words: Partial<Words> & { portrait?: string }): Promise<Member> {
  const { introLang, ...rest } = words
  const { data, error } = await house()
    .from('profiles')
    .update({ ...rest, ...(introLang && { intro_lang: introLang }) })
    .eq('id', id)
    .select(EVERYTHING)
    .single()
  check(error)
  return read(data as Row)
}

export async function saveLang(id: string, lang: Lang) {
  await house().from('members').update({ lang }).eq('id', id)
}

type Calls = Database['public']['Functions']
export async function ask<K extends keyof Calls>(
  what: K,
  ...[args]: Calls[K]['Args'] extends Record<PropertyKey, never> ? [] : [Calls[K]['Args']]
) {
  const { data, error } = await house().rpc(what as string as never, args as never)
  check(error)
  return data as unknown as Calls[K]['Returns']
}

export const signOut = () => house().auth.signOut({ scope: 'local' })

// ---------- Portraits ----------

const shelf = () => house().storage.from('portraits')
const PARTS = ['photo', 'relief'] as const

/** Every portrait that was fetched on this visit, so nobody is fetched twice. */
const fetched = new Map<string, Promise<Portrait>>()

export function portraitIn(id: string, folder: string): Promise<Portrait> {
  const key = `${id}/${folder}`
  let it = fetched.get(key)
  if (!it) {
    const part = async (name: string) => {
      const { data, error } = await shelf().download(`${key}/${name}`)
      check(error)
      return window.URL.createObjectURL(data!)
    }
    it = Promise.all(PARTS.map(part)).then(([photo, relief]) => ({ photo: photo!, relief: relief! }))
    it.catch(() => fetched.delete(key))
    fetched.set(key, it)
  }
  return it
}

/** Removes someone's portraits, except the one that is on their page. */
async function clearAway(id: string, keep?: string) {
  const { data, error } = await shelf().list(id)
  check(error)
  const old = data!.filter((f) => f.name !== keep).flatMap((f) => PARTS.map((p) => `${id}/${f.name}/${p}`))
  if (old.length) check((await shelf().remove(old)).error)
}

/** Stores a finished portrait and hangs it on the page. */
export async function hang(id: string, { photo, relief }: Finished): Promise<Member> {
  // Leftovers from an earlier try go first, because there is only room for a few.
  const before = await member(id)
  await clearAway(id, before.portrait ?? undefined)
  const folder = crypto.randomUUID()
  const sent = await Promise.all(
    [photo, relief].map((file, i) =>
      shelf().upload(`${id}/${folder}/${PARTS[i]}`, file, { contentType: file.type, cacheControl: '31536000' }),
    ),
  )
  sent.forEach((s) => check(s.error))
  const after = await save(id, { portrait: folder })
  // The old one may stay behind if this fails. The next portrait clears it away.
  void clearAway(id, folder).catch(() => {})
  return after
}

export async function deleteAccount(id: string) {
  try {
    // Asked first, so someone who may not leave yet doesn't lose their portrait.
    await ask('delete_account')
  } catch (e) {
    if (problemOf(e) !== 'portraits_first') throw e
    await clearAway(id)
    await ask('delete_account')
  }
  await signOut()
}

/** For admins: someone else's whole account, if it is still as they saw it. */
export async function deletePerson({ id, status }: Member) {
  await ask('delete_person', { whose: id, seen: status })
  // The account is gone by now. If a portrait stays behind, the next time clears it away.
  await sweep().catch(() => {})
}

/** Removes portraits of accounts that are gone. The database refuses anyone else's. */
async function sweep() {
  const [{ data, error }, people] = await Promise.all([shelf().list('', { limit: 1000 }), everyone()])
  check(error)
  const here = new Set(people.map((p) => p.id))
  await Promise.all(data!.filter((f) => !here.has(f.name)).map((f) => clearAway(f.name)))
}

// ---------- As the pages show them ----------

export const asPerson = (m: Member, portrait: Portrait): PageOwner => ({
  username: m.username ?? '',
  name: m.name ?? '',
  intro: m.intro ?? '',
  introLang: m.introLang,
  disciplines: m.disciplines.map((id) => ({ id, verified: m.checkmarks.includes(id) })),
  portrait,
})
