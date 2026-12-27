/**
 * From rows in the database to what the pages show. Used by the site itself and,
 * while it is being built, by scripts/house.ts. That script runs without Vite,
 * so nothing but types may be imported here.
 */
import type { Database } from '../house/database'
import type { MediaRef, MediaType } from '../lib/media/types'
import type { Discipline, Lang, Person, Post } from './types'

type Row<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row']

/** Everything there is to know about a post, in one question. It names no column, so a new one may come later than the site. */
export const WHOLE_POST = '*, post_files(*, files(*))' as const
export type PostRow = Row<'posts'> & {
  post_files: { place: number; moment?: number | null; original_url: string; files: Row<'files'> | null }[]
}
export type ProfileRow = Row<'profiles'>
export type DisciplineRow = Row<'disciplines'>

export const disciplineFrom = (row: DisciplineRow): Discipline => ({
  id: row.id,
  name: { id: row.name_id, en: row.name_en },
  ...((row.short_en || row.short_id) && {
    short: { ...(row.short_id && { id: row.short_id }), ...(row.short_en && { en: row.short_en }) },
  }),
  ...(!row.offered && { retired: true as const }),
})

export const batchFrom = (batch: string): Person['batch'] =>
  batch === 'home' || batch === 'friend' ? batch : Number(batch)

/** What is stored about a file, without the address of any picture. */
export const mediaFrom = (file: Row<'files'>, originalUrl: string, moment?: number | null): MediaRef => ({
  provider: 'google-drive',
  fileId: file.id,
  originalUrl,
  type: (file.kind ?? 'photo') as MediaType,
  ...(file.resource_key && { resourceKey: file.resource_key }),
  ...(file.width && file.height && { width: file.width, height: file.height }),
  ...(!file.pictured && file.state === 'ready' && { plain: true as const }),
  ...(typeof moment === 'number' && { moment }),
})

export const filesOf = (row: PostRow) =>
  row.post_files.toSorted((a, b) => a.place - b.place).flatMap((f) => (f.files ? [{ ...f, files: f.files }] : []))

/** A published post as visitors see it. */
export function postFrom(row: PostRow, author: string): Post | undefined {
  const [first, ...rest] = filesOf(row).map((f) => mediaFrom(f.files, f.original_url, f.moment))
  if (row.status !== 'published' || !row.address || !row.disciplines.length || !first) return undefined
  return {
    id: row.address,
    author,
    disciplines: row.disciplines,
    status: 'published',
    media: [first, ...rest],
    caption: row.caption ?? '',
    lang: row.lang as Lang,
    ...(row.client && { client: row.client }),
    gear: row.gear,
    software: row.software,
  }
}

/** What scripts/house.ts writes. The portraits are paths within the site. */
export interface House {
  /** When the database was read. */
  at: string
  disciplines: Discipline[]
  people: (Person & Required<Pick<Person, 'portrait'>>)[]
  posts: Post[]
  /** Pictures from the videos themselves: chosen by their authors, or where Google's is black. Named by `stillOf`. */
  stills: Record<string, string>
  /** By address, such as "ayu" or "ayu/pasar-pagi": what a chat shows when someone shares that page. */
  cards?: Record<string, string>
}
