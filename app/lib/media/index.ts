import { drive } from './drive'
import { portraitOf, sample, samples } from './sample'
import { stillOf } from './still'
import type { MediaProvider, MediaRef } from './types'

const providers: Record<string, MediaProvider> = { [drive.id]: drive, [samples.id]: samples }

export function providerFor(ref: MediaRef): MediaProvider {
  const provider = providers[ref.provider]
  if (!provider) throw new Error(`Unknown media provider: ${ref.provider}`)
  return provider
}

/**
 * Pictures from the videos themselves: the moments that authors chose, and one wherever Google only has
 * a black picture. scripts/stills.ts makes them. While someone chooses a cover, their browser does.
 */
const stills = new Map<string, string>()
let known = new WeakMap<MediaRef, readonly string[]>()
const watching = new Set<() => void>()
/** Tells whoever shows a picture that there may be a better one now. */
export const tellPictures = () => watching.forEach((tell) => tell())
/** Calls back whenever more is known about a picture. */
export function whenLooked(tell: () => void) {
  watching.add(tell)
  return () => void watching.delete(tell)
}

export function hangStills(found: Readonly<Record<string, string>>) {
  Object.entries(found).forEach(([name, url]) => stills.set(name, url))
  known = new WeakMap()
  tellPictures()
}
/** Until the chosen moment is there, any other picture from the video is still better than Google's. */
const stillFor = (ref: MediaRef) => stills.get(stillOf(ref)) ?? stills.get(ref.fileId)
export const hasStill = (ref: MediaRef) => !!stillFor(ref)
/** Whether the moment that its author chose can be shown. */
export const hasMoment = (ref: MediaRef) => stills.has(stillOf(ref))

/** Addresses to try for a picture, best first. The same list is returned every time, until there is a better one. */
export function picture(ref: MediaRef): readonly string[] {
  let urls = known.get(ref)
  if (!urls) {
    const still = stillFor(ref)
    known.set(ref, (urls = still ? [still] : ref.plain ? [] : providerFor(ref).imageUrls(ref, 1200)))
  }
  return urls
}

const thrifty = () =>
  typeof navigator !== 'undefined' && (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
/** The same for a picture that fills the whole screen. A visitor who saves data gets the usual one. */
export const largePicture = (ref: MediaRef): readonly string[] =>
  thrifty() ? picture(ref) : providerFor(ref).imageUrls(ref, 2048)

/** Something to watch, hear or leaf through, which only the media host itself can show. */
export const opens = (ref: MediaRef) => ref.type === 'video' || ref.type === 'audio' || ref.type === 'other'

/**
 * A video may start by itself, but never without its sound (DPT, 2026-12-26).
 * Browsers only allow sound after a visitor has pressed something on the page. So a video that was opened
 * from the wall starts, and one that was opened from a link waits for a press on play.
 * It also waits for people who save data, or who asked their device for less movement.
 */
export const playsAlone = (ref: MediaRef): boolean =>
  ref.type === 'video' &&
  !!navigator.userActivation?.hasBeenActive &&
  !thrifty() &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches

/** How wide it is for its height, as far as anyone knows. */
export const shapeOf = ({ width, height }: MediaRef) => (width && height ? width / height : undefined)

/** Every link in a text that was pasted, one by one, even when they stick together. */
export const linksIn = (text: string): string[] =>
  text
    .replace(/https?:\/\//gi, ' $&')
    .split(/[\s,;<>"]+/)
    .filter(Boolean)

export { drive, portraitOf, sample }
export { drawn, drawnFrom, finishedIn, framesOf, isDark, linesFor, type Frame } from './cover'
export type { Portrait } from './sample'
export type * from './types'
