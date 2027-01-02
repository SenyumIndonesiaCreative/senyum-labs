/** People's own work: reading it, checking what they paste, and saving it. */
import { filesOf, mediaFrom, WHOLE_POST, type PostRow } from '~/data/rows'
import type { Lang, Post } from '~/data/types'
import { drive, type LinkProblem, type MediaRef } from '~/lib/media'
import { ask, check, house, type Problem } from '.'
import type { Kind } from './lists'

/** A Google Drive file in a post, with what Google said about it last. */
export interface WorkFile {
  media: MediaRef
  /** Visitors can open it. */
  ready: boolean
  /** Google has a picture of it. */
  pictured: boolean
  /** Anyone with the link could change the original. */
  editable: boolean
}
/** One post as its author has it. */
export interface Work {
  id: string
  address: string | null
  disciplines: string[]
  caption: string
  lang: Lang
  client: string
  gear: string[]
  software: string[]
  files: WorkFile[]
  published: boolean
  /** An admin's words on why visitors can't see it. */
  hidden: string | null
  changedAt: string
}
export type WorkWords = Pick<
  Work,
  'disciplines' | 'caption' | 'lang' | 'client' | 'gear' | 'software' | 'files'
>
export const MOST_FILES = 10
/** With this many posts that visitors can see, someone's certificate opens. The database counts the same. */
export const OPENS_AT = 7

const fileFrom = (
  row: NonNullable<PostRow['post_files'][number]['files']>,
  url: string,
  moment?: number | null,
): WorkFile => ({
  media: mediaFrom(row, url, moment),
  ready: row.state === 'ready',
  pictured: row.pictured,
  editable: row.editable,
})
const read = (row: PostRow): Work => ({
  id: row.id,
  address: row.address,
  disciplines: row.disciplines,
  caption: row.caption ?? '',
  lang: row.lang as Lang,
  client: row.client ?? '',
  gear: row.gear,
  software: row.software,
  files: filesOf(row).map((f) => fileFrom(f.files, f.original_url, f.moment)),
  published: row.status === 'published',
  hidden: row.hidden,
  changedAt: row.changed_at,
})

/** Someone's posts, in their own order. Whose drafts come along is up to the database: only one's own. */
export async function worksOf(author: string): Promise<Work[]> {
  const { data, error } = await house()
    .from('posts')
    .select(WHOLE_POST)
    .eq('author', author)
    .order('place')
    .order('created_at', { ascending: false })
  check(error)
  return (data as unknown as PostRow[]).map(read)
}

export class LinkError extends Error {
  constructor(readonly problem: LinkProblem) {
    super(problem)
  }
}
/** Asks Google, through the database, what a link leads to and whether visitors can open it. */
export async function lookAt(media: Pick<MediaRef, 'fileId' | 'resourceKey' | 'originalUrl'>): Promise<WorkFile> {
  const row = await ask('check_file', {
    file: media.fileId,
    ...(media.resourceKey && { resource_key: media.resourceKey }),
  })
  return fileFrom(row, media.originalUrl)
}
export function fromLink(link: string) {
  const found = drive.parse(link)
  if (!found.ok) throw new LinkError(found.problem)
  const { fileId, resourceKey } = found
  // Built again from its parts, so nothing else from the link is stored.
  const bare = { provider: drive.id, type: 'photo' as const, originalUrl: '', fileId, ...(resourceKey && { resourceKey }) }
  return { ...bare, originalUrl: drive.externalUrl(bare) }
}

/** Saves a post, or starts one. Answers with its id. */
export const saveWork = (id: string | undefined, w: WorkWords): Promise<string> =>
  ask('save_post', {
    // Without an id, the database starts a new draft.
    which: (id ?? null) as string,
    in_disciplines: w.disciplines,
    in_caption: w.caption,
    in_lang: w.lang,
    in_client: w.client,
    in_gear: w.gear,
    in_software: w.software,
    in_files: w.files.map(({ media: { fileId, originalUrl, moment } }) => ({
      id: fileId,
      url: originalUrl,
      ...(moment !== undefined && { moment }),
    })),
  })

/** What people here use most and who they worked for, to choose from. */
export async function commonNames(): Promise<Record<Kind, string[]>> {
  const rows = await ask('common_kit')
  const of = (kind: string) => rows.filter((r) => r.kind === kind).map((r) => r.name)
  return { gear: of('gear'), software: of('software'), client: of('client') }
}

export type Lack = Extract<
  Problem,
  'files_missing' | 'file_closed' | 'picture_missing' | 'discipline_missing' | 'kit_missing'
>
/** What still has to happen before visitors may see it. The database has the last word on this. */
export function lacks(w: WorkWords): Lack[] {
  const list: Lack[] = []
  if (!w.files.length) list.push('files_missing')
  else if (w.files.some((f) => !f.ready)) list.push('file_closed')
  else if (!w.files[0]!.pictured) list.push('picture_missing')
  if (!w.disciplines.length) list.push('discipline_missing')
  if (!w.gear.length && !w.software.length) list.push('kit_missing')
  return list
}

/** A post as visitors would see it. Without a file there is nothing to see. */
export function asPost(w: WorkWords & Partial<Pick<Work, 'id' | 'address'>>, author: string): Post | undefined {
  const [first, ...rest] = w.files.map((f) => f.media)
  return (
    first && {
      id: w.address ?? w.id ?? 'new',
      author,
      disciplines: w.disciplines.length ? w.disciplines : ['other'],
      status: 'published',
      media: [first, ...rest],
      caption: w.caption.trim(),
      lang: w.lang,
      ...(w.client.trim() && { client: w.client.trim() }),
      gear: w.gear,
      software: w.software,
    }
  )
}

/** When the site that visitors see right now was made. */
export async function builtAt(): Promise<number> {
  // The question mark makes every address new, so nobody answers from memory.
  const answer = await fetch(`${import.meta.env.BASE_URL}built.json?${Date.now()}`, { cache: 'no-store' })
  if (!answer.ok) throw new Error(String(answer.status))
  return Date.parse(((await answer.json()) as { at: string }).at)
}

