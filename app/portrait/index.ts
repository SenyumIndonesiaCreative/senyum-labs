/**
 * From a photo to a portrait, all on the visitor's own device. The photo itself
 * is never sent anywhere; only the two finished pictures are kept.
 */
import type { Portrait } from '~/lib/media'
import { LOOK, type Face } from './face'
import { RELIEF, TONE, type Made } from './make'
import type { Answer, Job } from './worker'

/** The part of the photo that becomes the portrait: a square, in pixels of the photo. */
export interface Frame {
  x: number
  y: number
  side: number
}
export interface Photo {
  image: ImageBitmap
  face?: Face
  /** The frame that suits this face. */
  best: Frame
}
export type PhotoProblem = 'unreadable' | 'small' | 'nobody' | 'several' | 'failed'
/** What could be better about a finished portrait. Nothing here stops anyone. */
export type Hint = 'dim' | 'busy'

export class PhotoError extends Error {
  constructor(readonly problem: PhotoProblem) {
    super(problem)
  }
}

let worker: Worker | undefined
let jobs = 0
type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never
function ask(job: WithoutId<Job>): Promise<Answer> {
  worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  const own = worker
  const id = ++jobs
  return new Promise((done, fail) => {
    const quit = new AbortController()
    const listen = (data: Answer | undefined) => {
      if (data && data.id !== id) return
      quit.abort()
      if (!data || 'problem' in data) fail(new PhotoError('failed'))
      else done(data)
    }
    own.addEventListener('message', (e: MessageEvent<Answer>) => listen(e.data), quit)
    own.addEventListener(
      'error',
      () => {
        worker = undefined
        listen(undefined)
      },
      quit,
    )
    own.postMessage({ ...job, id })
  })
}

function sheet(size: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  return canvas.getContext('2d', { willReadFrequently: true })!
}

/** Photos are kept at most this large. A portrait needs far less. */
const MOST = 1800
/** The least distance between the eyes, in pixels, that still gives a clear drawing. */
const EYES = 42
/** In every portrait the eyes are this far apart and this high, as shares of the frame. */
const APART = 0.2
const HIGH = 0.4
/** The least a person fills of the frame. Even a face that is moved far away fills more than this. */
const LEAST = 0.05

async function open(file: Blob): Promise<ImageBitmap> {
  try {
    const whole = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const k = MOST / Math.max(whole.width, whole.height)
    if (k >= 1) return whole
    const less = await createImageBitmap(whole, {
      resizeWidth: Math.round(whole.width * k),
      resizeHeight: Math.round(whole.height * k),
      resizeQuality: 'high',
    })
    whole.close()
    return less
  } catch {
    throw new PhotoError('unreadable')
  }
}

/** Looks for faces in one square part of the photo. */
async function look(image: ImageBitmap, { x, y, side }: Frame): Promise<Face[]> {
  const c = sheet(LOOK)
  c.imageSmoothingQuality = 'high'
  c.drawImage(image, x, y, side, side, 0, 0, LOOK, LOOK)
  const answer = await ask({ do: 'find', pixels: c.getImageData(0, 0, LOOK, LOOK).data })
  if (!('faces' in answer)) throw new PhotoError('failed')
  const wide = (v: number) => (x + v * side) / image.width
  const tall = (v: number) => (y + v * side) / image.height
  return answer.faces.map((f) => ({
    sure: f.sure,
    x: wide(f.x),
    y: tall(f.y),
    w: (f.w * side) / image.width,
    h: (f.h * side) / image.height,
    eyes: f.eyes.map(([a, b]) => [wide(a), tall(b)]) as Face['eyes'],
  }))
}

/** Keeps the frame where the photo has something to show. Only above the head it may stick out. */
export function fit({ x, y, side }: Frame, { width, height }: { width: number; height: number }): Frame {
  const s = Math.min(Math.max(side, 120), width, height * 1.25)
  return {
    side: s,
    x: Math.min(Math.max(x, 0), width - s),
    y: Math.min(Math.max(y, -s * 0.25), height - s),
  }
}

/** The usual frame for a face. */
export function frameFor(eyes: Face['eyes'], size: { width: number; height: number }): Frame {
  const [a, b] = eyes.map(([x, y]) => [x * size.width, y * size.height]) as [[number, number], [number, number]]
  const side = Math.hypot(b[0] - a[0], b[1] - a[1]) / APART
  return fit({ side, x: (a[0] + b[0]) / 2 - side / 2, y: (a[1] + b[1]) / 2 - side * HIGH }, size)
}

export async function readPhoto(file: Blob): Promise<Photo> {
  const image = await open(file)
  const { width, height } = image
  const long = Math.max(width, height)
  const short = Math.min(width, height)
  // The whole photo first, then closer, because the model misses faces that are small.
  const places: Frame[] = [
    { x: (width - long) / 2, y: (height - long) / 2, side: long },
    { x: (width - short) / 2, y: 0, side: short },
    { x: width / 2 - short * 0.3, y: height * 0.4 - short * 0.3, side: short * 0.6 },
  ]
  for (const place of places) {
    const faces = await look(image, place)
    const [face, other] = faces
    if (!face) continue
    if (other && other.sure > 0.75 && other.w > face.w * 0.6) throw new PhotoError('several')
    const [a, b] = face.eyes
    if (Math.hypot((b[0] - a[0]) * width, (b[1] - a[1]) * height) < EYES) throw new PhotoError('small')
    return { image, face, best: frameFor(face.eyes, image) }
  }
  throw new PhotoError('nobody')
}

const blob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((done, fail) => {
    // Browsers that can't write WebP hand back a PNG, which would be too heavy.
    canvas.toBlob(
      (b) => {
        if (b?.type === 'image/webp') return done(b)
        canvas.toBlob((j) => (j ? done(j) : fail(new PhotoError('failed'))), 'image/jpeg', 0.92)
      },
      'image/webp',
      0.9,
    )
  })

export interface Finished {
  photo: Blob
  relief: Blob
  hint?: Hint
}

function paint(size: number, colour: (i: number) => [number, number, number]) {
  const c = sheet(size)
  const data = c.createImageData(size, size)
  for (let i = 0; i < size * size; i++) data.data.set([...colour(i), 255], i * 4)
  c.putImageData(data, 0, 0)
  return blob(c.canvas)
}

export async function drawPortrait({ image }: Photo, { x, y, side }: Frame, light: number): Promise<Finished> {
  const c = sheet(TONE)
  c.imageSmoothingQuality = 'high'
  c.drawImage(image, x, y, side, side, 0, 0, TONE, TONE)
  const answer = await ask({ do: 'make', light, pixels: c.getImageData(0, 0, TONE, TONE).data })
  if (!('made' in answer)) throw new PhotoError('failed')
  const { tone, height, outline, fills, contrast }: Made = answer.made
  // A drawing or a logo can look like a face, but there is no person in it to draw.
  if (fills < LEAST) throw new PhotoError('nobody')
  const [photo, relief] = await Promise.all([
    paint(TONE, (i) => [tone[i]!, tone[i]!, tone[i]!]),
    paint(RELIEF, (i) => [height[i]!, outline[i]!, 0]),
  ])
  return { photo, relief, hint: contrast < 0.3 ? 'dim' : fills > 0.86 || fills < 0.2 ? 'busy' : undefined }
}

/** Addresses for a portrait that only exists on this page. */
export function addressesOf({ photo, relief }: Finished): Portrait & { release(): void } {
  const it = { photo: URL.createObjectURL(photo), relief: URL.createObjectURL(relief) }
  return {
    ...it,
    release() {
      URL.revokeObjectURL(it.photo)
      URL.revokeObjectURL(it.relief)
    },
  }
}
