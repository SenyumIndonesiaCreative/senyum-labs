/** Looking into a video, to choose the picture that stands for it. Everything happens in the browser of its author. */
import { hangStills, hasMoment, providerFor, type MediaRef } from '~/lib/media'
import { stillOf } from '~/lib/media/still'
import { ask } from '.'

/** A video that doesn't answer for this long won't answer at all. */
const PATIENCE = 30_000
/** At most this large, like the pictures that scripts/stills.ts takes. */
const [WIDEST, HIGHEST] = [1200, 1920]

let key: Promise<string | null> | undefined
/**
 * Where a browser can read the video itself, or nothing when it can't. Google only lets a page do that with a key.
 * The database hands it to people who are signed in, so it isn't in the site.
 */
export async function wayTo(media: MediaRef): Promise<string | undefined> {
  key ??= ask('video_key')
  const mine = await key.catch(() => {
    key = undefined
    return null
  })
  return mine ? providerFor(media).filmUrl(media, mine) : undefined
}

/** Waits for one thing to happen to a video, or for its failure. */
const until = (film: HTMLVideoElement, what: string) =>
  new Promise<void>((done, fail) => {
    const quit = new AbortController()
    const end = (then: () => void) => () => {
      clearTimeout(late)
      quit.abort()
      then()
    }
    const late = setTimeout(end(() => fail(new Error('It takes too long.'))), PATIENCE)
    film.addEventListener(what, end(done), { signal: quit.signal })
    film.addEventListener('error', end(() => fail(new Error(film.error?.message || 'It can’t be played.'))), { signal: quit.signal })
  })

/** Opens a video without playing it. */
export async function openFilm(film: HTMLVideoElement, src: string): Promise<void> {
  // Without this, nobody may take a picture from a video of another site.
  film.crossOrigin = src.startsWith('blob:') ? null : 'anonymous'
  film.muted = true
  film.playsInline = true
  film.preload = 'auto'
  film.src = src
  await until(film, 'loadedmetadata')
  // Some browsers play only the sound of a video they don't know.
  if (!film.videoWidth || !Number.isFinite(film.duration)) throw new Error('It has no picture.')
}
export function shutFilm(film: HTMLVideoElement) {
  film.removeAttribute('src')
  film.load()
}

/** Goes to a moment, in thousandths of a second. Done once its picture is there. */
export async function goTo(film: HTMLVideoElement, moment: number): Promise<void> {
  const there = until(film, 'seeked')
  // A little later, because a moment is rounded and a browser shows the last picture that isn't after it.
  film.currentTime = Math.min(film.duration, (moment + 2) / 1000)
  await there
}

/** What the video shows right now. */
export async function printOf(film: HTMLVideoElement): Promise<Blob> {
  const { videoWidth: w, videoHeight: h } = film
  const k = Math.min(1, WIDEST / w, HIGHEST / h)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * k)
  canvas.height = Math.round(h * k)
  const paper = canvas.getContext('2d')!
  paper.imageSmoothingQuality = 'high'
  paper.drawImage(film, 0, 0, canvas.width, canvas.height)
  return new Promise((done, fail) =>
    canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('There is no picture.'))), 'image/jpeg', 0.86),
  )
}

/** Shows a chosen picture everywhere on this visit. Everyone else sees it once the site is built again. */
export const hangPrint = (media: MediaRef, print: Blob) =>
  hangStills({ [stillOf(media)]: URL.createObjectURL(print) })

let line: Promise<unknown> = Promise.resolve()
const tried = new Set<string>()
/**
 * The site doesn't have the picture of a draft, or of a change that is still on its way. Then it is taken
 * from the video again, one video at a time, because each of them can be large.
 */
export function bring(media: MediaRef): Promise<unknown> {
  const name = stillOf(media)
  if (media.moment === undefined || hasMoment(media) || tried.has(name)) return line
  tried.add(name)
  return (line = line.then(async () => {
    const src = await wayTo(media)
    if (!src || hasMoment(media)) return
    const film = document.createElement('video')
    try {
      await openFilm(film, src)
      await goTo(film, media.moment!)
      hangPrint(media, await printOf(film))
    } catch {
      // Google's picture stays in its place.
    } finally {
      shutFilm(film)
    }
  }))
}
