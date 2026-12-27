import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { filesOf, postFrom, type PostRow } from '~/data/rows'
import { isOpen } from '~/data/source'
import { asPost, fromLink, lacks, LinkError, type WorkFile, type WorkWords } from '~/house/posts'
import { drawn, drawnFrom, drive, finishedIn, framesOf, hangStills, hasMoment, isDark, largePicture, linesFor, linksIn, opens, picture, shapeOf, type MediaRef } from '~/lib/media'
import { stillOf } from '~/lib/media/still'
import { isBlack } from '~/lib/media/cover'
import { best, isFlat } from '../scripts/stills.ts'
import { moved } from '~/lib/use-order'

const id = (name: string) => name.padEnd(28, 'x')
const file = (name: string, more: Partial<NonNullable<PostRow['post_files'][number]['files']>> = {}) => ({
  id: id(name),
  resource_key: null,
  kind: 'photo',
  width: 3000,
  height: 2000,
  pictured: true,
  editable: false,
  state: 'ready',
  missed: 0,
  checked_at: '',
  ...more,
})
const row = (more: Partial<PostRow> = {}): PostRow => ({
  id: 'b1',
  author: 'a1',
  address: 'pasar-pagi',
  discipline: 'photography',
  disciplines: ['photography', 'aerial'],
  caption: 'Pasar pagi.',
  lang: 'id',
  client: null,
  gear: ['Fujifilm X-T5'],
  software: [],
  status: 'published',
  hidden: null,
  place: 0,
  published_at: '',
  changed_at: '',
  created_at: '',
  post_files: [
    { place: 1, original_url: 'https://drive.google.com/b', files: file('b', { kind: 'video', pictured: false }) },
    { place: 0, original_url: 'https://drive.google.com/a', files: file('a') },
  ],
  ...more,
})

describe('a post from the database', () => {
  it('shows its files in their order, and has no Smiles yet', () => {
    const post = postFrom(row(), 'kira')!
    expect(post).toMatchObject({ id: 'pasar-pagi', author: 'kira', caption: 'Pasar pagi.', gear: ['Fujifilm X-T5'] })
    expect(post.disciplines).toEqual(['photography', 'aerial'])
    expect(post.media.map((m) => m.fileId)).toEqual([id('a'), id('b')])
    expect(post).not.toHaveProperty('smiles')
    expect(post).not.toHaveProperty('client')
  })
  it('is never made from a draft, or from a post without a file', () => {
    expect(postFrom(row({ status: 'draft' }), 'kira')).toBeUndefined()
    expect(postFrom(row({ post_files: [] }), 'kira')).toBeUndefined()
    expect(postFrom(row({ disciplines: [] }), 'kira')).toBeUndefined()
    expect(filesOf(row({ post_files: [{ place: 0, original_url: '', files: null }] }))).toEqual([])
  })
  it('knows the shape of a picture, and when there is none', () => {
    const [first, second] = postFrom(row(), 'kira')!.media
    expect(shapeOf(first)).toBeCloseTo(1.5)
    expect(picture(first)).toHaveLength(2)
    expect(opens(first)).toBe(false)
    expect(picture(second!)).toEqual([])
    expect(opens(second!)).toBe(true)
  })
  it('stores no address of a picture', () => {
    expect(JSON.stringify(postFrom(row(), 'kira'))).not.toMatch(/googleusercontent|thumbnail|preview/)
  })
})

describe('pasted links', () => {
  const a = `https://drive.google.com/file/d/${id('a')}/view?usp=sharing`
  const b = `https://drive.google.com/open?id=${id('b')}&resourcekey=0-abc`
  it('are found one by one, however they are pasted', () => {
    for (const text of [`${a}\n${b}`, `${a} ${b}`, `${a}, ${b}`, a + b]) expect(linksIn(text)).toEqual([a, b])
    expect(linksIn('  ')).toEqual([])
  })
  it('are stored without anything that isn’t needed', () => {
    expect(fromLink(a)).toMatchObject({
      fileId: id('a'),
      originalUrl: `https://drive.google.com/file/d/${id('a')}/view`,
    })
    expect(fromLink(b).resourceKey).toBe('0-abc')
    expect(() => fromLink('https://drive.google.com/drive/folders/abc')).toThrow(LinkError)
  })
})

describe('what a post still needs', () => {
  const ready: WorkFile = { media: fromLink(`https://drive.google.com/file/d/${id('a')}/view`), ready: true, pictured: true, editable: false }
  const words = (more: Partial<WorkWords> = {}): WorkWords => ({
    disciplines: ['video', 'video-editing'],
    caption: '',
    lang: 'id',
    client: '',
    gear: [],
    software: ['CapCut'],
    files: [ready],
    ...more,
  })
  it('is nothing with a file, a discipline and one gear or one software', () => {
    expect(lacks(words())).toEqual([])
    expect(lacks(words({ gear: ['Pencil'], software: [] }))).toEqual([])
  })
  it('is said one by one', () => {
    expect(lacks(words({ files: [], disciplines: [], software: [] }))).toEqual([
      'files_missing',
      'discipline_missing',
      'kit_missing',
    ])
    expect(lacks(words({ files: [ready, { ...ready, ready: false }] }))).toEqual(['file_closed'])
    expect(lacks(words({ files: [{ ...ready, pictured: false }, ready] }))).toEqual(['picture_missing'])
  })
  it('doesn’t stop anyone from looking at it', () => {
    expect(asPost(words({ files: [] }), 'kira')).toBeUndefined()
    expect(asPost(words({ client: ' ' }), 'kira')).not.toHaveProperty('client')
  })
})

describe('a cover that its author chose', () => {
  const chosen = (moment?: number): MediaRef => ({
    provider: 'google-drive',
    fileId: id('chosen'),
    originalUrl: '',
    type: 'video',
    ...(moment !== undefined && { moment }),
  })
  it('comes from the database as a moment, and only when there is one', () => {
    const at = (moment: number | null) =>
      postFrom(row({ post_files: row().post_files.map((f) => ({ ...f, moment })) }), 'kira')!.media[0]
    expect(at(12480).moment).toBe(12480)
    expect(at(0).moment).toBe(0)
    expect(at(null)).not.toHaveProperty('moment')
  })
  it('has a name of its own for each moment', () => {
    expect(stillOf(chosen())).toBe(id('chosen'))
    expect(new Set([undefined, 0, 1, 12480].map((m) => stillOf(chosen(m)))).size).toBe(4)
  })
  it('shows as soon as its picture is there, and never the one of another moment', () => {
    const [first, second] = [chosen(1000), chosen(2000)]
    expect(picture(first)[0]).toMatch(/googleusercontent/)
    hangStills({ [stillOf(first)]: '/stills/first.jpg' })
    expect(picture(first)).toEqual(['/stills/first.jpg'])
    expect([hasMoment(first), hasMoment(second)]).toEqual([true, false])
    expect(picture(second)[0]).toMatch(/googleusercontent/)
    hangStills({ [id('chosen')]: '/stills/any.jpg' })
    expect(picture(second)).toEqual(['/stills/any.jpg'])
    expect(picture(first)).toEqual(['/stills/first.jpg'])
  })
  it('can be looked for in Google Drive, except in files that need a second key', () => {
    expect(drive.filmUrl(chosen(), 'a&b')).toMatch(/^https:\/\/www\.googleapis\.com\/drive\/v3\/files\/.*alt=media.*key=a%26b$/)
    expect(drive.filmUrl({ ...chosen(), resourceKey: '0-abc' }, 'a')).toBeUndefined()
  })
})

describe('the cover of something that plays', () => {
  const of = (type: MediaRef['type'], name: string = type): MediaRef => ({
    provider: 'google-drive',
    fileId: id(name),
    originalUrl: '',
    type,
  })
  const [photo, video] = [of('photo'), of('video')]
  it('is the one photo in front of it', () => {
    expect(framesOf([photo, video])).toEqual([{ file: video, cover: photo }])
    expect(framesOf([photo, of('audio')])).toHaveLength(1)
  })
  it('leaves every other post as it is', () => {
    for (const files of [[photo], [video], [video, photo], [photo, of('photo', 'b')], [photo, video, photo]]) {
      expect(framesOf(files)).toEqual(files.map((file) => ({ file, cover: file })))
    }
  })
  it('lets a wall show its first post that has a picture', () => {
    const [sound, first, second] = [{ ...of('audio'), plain: true as const }, of('photo', 'one'), of('photo', 'two')]
    expect(drawnFrom([{ media: [sound] }, { media: [first] }, { media: [second] }])).toBe(picture(first))
    expect(drawnFrom([])).toEqual([])
  })
  it('lets the opening show a photo or a design, never a video or a picture that stands for one', () => {
    const design = of('other', 'design')
    const clips = [[video], [photo, video], [of('gif')], [photo, of('audio')], [{ ...design, plain: true as const }]]
    const wall = (...posts: MediaRef[][]) => finishedIn(posts.map((media) => ({ media })))
    expect(wall(...clips)).toBeUndefined()
    expect(wall()).toBeUndefined()
    expect(wall(...clips, [photo], [design])).toBe(photo)
    expect(wall(...clips, [design], [photo])).toBe(design)
    expect(wall([video, photo, design])).toBe(photo)
    expect(largePicture(photo)[0]).toMatch(/=w2048$/)
  })
  it('knows a black picture from a night with a light in it', () => {
    const black = new Uint8ClampedArray(16 * 16 * 4).fill(6)
    expect(isBlack(black)).toBe(true)
    black.set([240, 200, 90], 400)
    expect(isBlack(black)).toBe(false)
  })
  it('is the picture that the site took from the video, when there is one', () => {
    const black = of('video', 'black')
    hangStills({ [black.fileId]: '/stills/black.jpg' })
    expect(picture(black)).toEqual(['/stills/black.jpg'])
    expect(isDark(black)).toBe(false)
    expect(drawn(black)).toEqual(['/stills/black.jpg'])
  })
  it('comes from a moment with something to see', () => {
    const shot = (light: number, dark: number, every = 2) =>
      Uint8Array.from({ length: 1024 }, (_, i) => (i % every ? dark : light))
    const [black, white, dim, bright, credits] = [shot(9, 4), shot(250, 250), shot(60, 20), shot(210, 60), shot(255, 0, 30)]
    expect([black, white, dim, bright].map(isFlat)).toEqual([true, true, false, false])
    expect(best([black, dim, bright, credits])).toBe(2)
    expect(best([black, bright, shot(212, 58)])).toBe(1)
    expect(best([undefined, dim])).toBe(1)
    expect(best([black, undefined, white])).toBeUndefined()
  })
  it('draws the same lines for the same file, in its own shape', () => {
    const tall = { ...video, width: 1080, height: 1920 }
    expect(linesFor(tall)).toBe(linesFor({ ...tall }))
    expect(linesFor(tall)).toContain(encodeURIComponent('width="450" height="800"'))
  })
})

describe('someone’s own order', () => {
  it('moves one thing and keeps the rest', () => {
    expect(moved(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd'])
    expect(moved(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c'])
    expect(moved(['a'], 5, 0)).toEqual(['a'])
  })
})

describe('the real house', () => {
  it('stays out of the tests', () => expect(isOpen).toBe(false))
  it('is never added to the repository', () => {
    const ignored = readFileSync('.gitignore', 'utf8')
    expect(ignored).toContain('/app/data/house.json')
    expect(ignored).toContain('/public/portraits/')
  })
})

describe('the posts table', () => {
  const sql = readFileSync('supabase/migrations/20261224160000_posts.sql', 'utf8')
  it('holds nothing that counts or ranks', () => {
    expect(sql.match(/create table public\.posts[^;]+;/)![0]).not.toMatch(/smile|view|score|like/i)
  })
  it('comes without the keys themselves', () => {
    expect(sql).not.toMatch(/AIza[\w-]{20}|github_pat_\w{20}|ghp_\w{20}/)
  })
})
