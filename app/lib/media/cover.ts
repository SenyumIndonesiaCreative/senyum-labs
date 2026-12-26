import type { MediaRef } from './types'
import { hasStill, opens, picture, providerFor, shapeOf } from './index'

/**
 * Google picks the picture of a video, and often that is its first moment: black.
 * Nobody should meet a black square. The site brings a better picture from the
 * video when it is built, and until then our own lines take its place.
 */
const dark = new Map<string, boolean | undefined>()
const waiting = new Set<() => void>()

/** Looks at a very small version once. When it can't be read, the picture stays. */
function look(ref: MediaRef) {
  dark.set(ref.fileId, undefined)
  const settle = (is: boolean) => {
    dark.set(ref.fileId, is)
    waiting.forEach((tell) => tell())
  }
  const image = new Image()
  image.crossOrigin = 'anonymous'
  image.referrerPolicy = 'no-referrer'
  image.onerror = () => settle(false)
  image.onload = () => {
    try {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 16
      const paper = canvas.getContext('2d', { willReadFrequently: true })!
      paper.drawImage(image, 0, 0, 16, 16)
      settle(isBlack(paper.getImageData(0, 0, 16, 16).data))
    } catch {
      settle(false)
    }
  }
  image.src = providerFor(ref).imageUrls(ref, 64)[0]!
}

/** Black all over. A night picture has at least a few lights in it. */
export function isBlack(pixels: ArrayLike<number>): boolean {
  let brightest = 0
  for (let i = 0; i < pixels.length; i += 4) {
    brightest = Math.max(brightest, pixels[i]! * 0.3 + pixels[i + 1]! * 0.59 + pixels[i + 2]! * 0.11)
  }
  return brightest < 28
}

/** True when its own picture is black, false when it isn't, and nothing while nobody knows yet. */
export function isDark(ref: MediaRef): boolean | undefined {
  if (ref.type !== 'video' || ref.plain || hasStill(ref)) return false
  if (!dark.has(ref.fileId) && typeof Image !== 'undefined') look(ref)
  return dark.get(ref.fileId)
}

/** Calls back whenever one more picture was looked at. */
export function whenLooked(tell: () => void) {
  waiting.add(tell)
  return () => void waiting.delete(tell)
}

/** The addresses the lines may draw from. None for a black picture. */
export const drawn = (ref: MediaRef): readonly string[] => (isDark(ref) ? [] : picture(ref))

/** The same for someone's wall, newest first: the first picture on it that isn't black. */
export const drawnFrom = (posts: readonly { media: readonly [MediaRef, ...MediaRef[]] }[]): readonly string[] => {
  const seen = posts.find(({ media: [first] }) => !first.plain && !isDark(first)) ?? posts[0]
  return seen ? drawn(seen.media[0]) : []
}

const lines = new Map<string, string>()

/** A quiet field of lines in the shape of the file. The same file always gets the same lines. */
export function linesFor(ref: MediaRef): string {
  let url = lines.get(ref.fileId)
  if (url) return url
  const ratio = shapeOf(ref) ?? 1
  const w = Math.round(600 * Math.sqrt(ratio))
  const h = Math.round(600 / Math.sqrt(ratio))
  const seed = [...ref.fileId].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 6283, 7) / 1000
  const paths: string[] = []
  for (let y = -60; y < h + 60; y += 13) {
    let d = ''
    for (let x = -20; x <= w + 20; x += 20) {
      const lift =
        26 * Math.sin(x / 150 + seed + y / 210) + 15 * Math.sin(x / 83 - y / 95 + seed * 2) + 9 * Math.sin(y / 47 + x / 320)
      d += `${d ? 'L' : 'M'}${x} ${(y + lift).toFixed(1)}`
    }
    paths.push(d)
  }
  url = `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path fill="#e2e1da" d="M0 0h${w}v${h}H0z"/><path fill="none" stroke="#141412" stroke-width="2.2" stroke-linejoin="round" d="${paths.join('')}"/></svg>`,
  )}`
  lines.set(ref.fileId, url)
  return url
}

/** One thing to look at in a post: the file, and the picture that stands for it. */
export interface Frame {
  file: MediaRef
  cover: MediaRef
}

/** A photo followed by one video, sound or PDF is its cover. Otherwise every file stands for itself. */
export function framesOf(files: readonly MediaRef[]): Frame[] {
  const [first, second] = files
  if (files.length === 2 && !opens(first!) && opens(second!)) return [{ file: second!, cover: first! }]
  return files.map((file) => ({ file, cover: file }))
}

const moves = ({ type }: MediaRef) => type === 'video' || type === 'gif' || type === 'audio'

/**
 * The newest photo or design on someone's wall. Never a video, nor a picture that only stands for one:
 * those look soft when they fill the screen.
 */
export const finishedIn = (posts: readonly { media: readonly MediaRef[] }[]): MediaRef | undefined =>
  posts
    .flatMap(({ media }) => framesOf(media))
    .find(({ file, cover }) => !moves(file) && !moves(cover) && !cover.plain)?.cover
