// Takes pictures from the videos and keeps them with the site, next to the
// portraits: the moment that its author chose as the cover, or one from the middle
// where Google only has a black picture. The video itself stays in Google Drive.
//
// It never stops the build. Without a picture, the site draws its own lines.
import { execFile } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { drive } from '../app/lib/media/drive.ts'
import { stillOf } from '../app/lib/media/still.ts'
import type { MediaRef } from '../app/lib/media/types.ts'
import { basePath, siteOrigin } from '../site.config.ts'

const run = promisify(execFile)
const shelf = 'stills'
/** Where in the video to look, from its start to its end. */
const MOMENTS = [0.12, 0.25, 0.4, 0.55, 0.7, 0.85]
/** Each moment is judged on a grey picture of this many pixels a side. */
const SIDE = 32

const why = (e: unknown) => (e instanceof Error ? (e.message.split('\n').findLast(Boolean) ?? '') : String(e))

/** One colour all over, such as black before a fade. There is nothing to see in it. */
export function isFlat(grey: Uint8Array): boolean {
  return Math.max(...grey) - Math.min(...grey) < 28
}

/** How much there is to see: the difference between light and dark, less when most of it is dark. */
export function interest(grey: Uint8Array): number {
  const mean = grey.reduce((sum, v) => sum + v, 0) / grey.length
  const spread = Math.sqrt(grey.reduce((sum, v) => sum + (v - mean) ** 2, 0) / grey.length)
  const lit = grey.filter((v) => v > 40).length / grey.length
  return isFlat(grey) ? 0 : spread * Math.min(1, lit * 1.6)
}

/** The moment with the most to see. Between two that are nearly as good, the earlier one. */
export function best(moments: readonly (Uint8Array | undefined)[]): number | undefined {
  const scores = moments.map((m) => (m ? interest(m) : 0))
  const most = Math.max(...scores)
  return most > 0 ? scores.findIndex((s) => s >= most * 0.9) : undefined
}

/** Reads one picture with ffmpeg, from a file or straight from an address, without fetching a whole video. */
const picture = async (from: string, at: number | undefined, ...how: string[]) =>
  (
    await run(
      'ffmpeg',
      ['-v', 'error', '-nostdin', ...(at === undefined ? [] : ['-ss', at.toFixed(2)]), '-i', from, '-frames:v', '1', ...how, '-'],
      { encoding: 'buffer', timeout: 60_000, maxBuffer: 2e7 },
    )
  ).stdout
const grey = async (from: string, at?: number) => {
  const pixels = await picture(from, at, '-vf', `scale=${SIDE}:${SIDE}:flags=area,format=gray`, '-f', 'rawvideo')
  if (pixels.length !== SIDE * SIDE) throw new Error('There was no picture.')
  return new Uint8Array(pixels)
}

/** A picture that the site already has from an earlier build, so that nothing is made twice. */
export async function kept(path: string): Promise<Uint8Array | undefined> {
  const answer = await fetch(siteOrigin + basePath + path, { signal: AbortSignal.timeout(20_000) })
  return answer.ok && answer.headers.get('content-type') === 'image/jpeg'
    ? new Uint8Array(await answer.arrayBuffer())
    : undefined
}

/** At most 1200 wide and 1920 high, and never larger than the video. */
const FIT = "scale='min(1200,iw)':'min(1920,ih)':force_original_aspect_ratio=decrease,format=yuvj420p"
/** Phones often film in HDR. Taken as it is, red turns brown in a normal picture, so its colours are translated. */
const FROM_HDR =
  'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=mobius:desat=0,zscale=t=bt709:m=bt709:r=full'

/** One finished picture for the site. It is empty when the video ends before that. */
async function print(from: string, at: number): Promise<Uint8Array> {
  const about = ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=color_transfer', '-of', 'csv=p=0', from]
  const { stdout } = await run('ffprobe', about, { timeout: 60_000 })
  const jpeg = (look: string) => picture(from, at, '-vf', look, '-q:v', '4', '-f', 'mjpeg')
  const isHdr = /arib-std-b67|smpte2084/.test(stdout)
  // Not every ffmpeg can translate them. Then a picture with dull colours is better than none.
  return new Uint8Array(await (isHdr ? jpeg(`${FROM_HDR},${FIT}`).catch(() => jpeg(FIT)) : jpeg(FIT)))
}

/**
 * The picture that its author saw when they chose this moment. ffmpeg gives the first one that isn't
 * earlier than what it is asked for, so it is asked a little early: the moment was rounded.
 * After the last picture there is nothing, and then the end of the video is close enough.
 */
export async function takeAt(from: string, moment: number): Promise<Uint8Array> {
  for (const early of [2, 100, 500]) {
    const it = await print(from, Math.max(0, moment - early) / 1000)
    if (it.length) return it
  }
  throw new Error(`There is no picture at ${moment / 1000} seconds.`)
}

async function take(video: MediaRef): Promise<Uint8Array> {
  const from = drive.fileUrl(video)
  const length = Number(
    (await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', from], { timeout: 60_000 })).stdout,
  )
  if (!(length > 0)) throw new Error('Nobody knows how long it is.')
  const moments = await Promise.all(MOMENTS.map((m) => grey(from, m * length).catch(() => undefined)))
  const one = best(moments)
  if (one === undefined) throw new Error('It is dark all the way through.')
  return print(from, MOMENTS[one]! * length)
}

/**
 * Google doesn't always say how large a video is. Its picture has the same shape, and the wall needs to know
 * whether it stands or lies. Without an answer it hangs square.
 */
export async function measure(files: readonly MediaRef[]): Promise<void> {
  for (const file of files) {
    if (file.plain || (file.width && file.height)) continue
    try {
      const about = ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0']
      const { stdout } = await run('ffprobe', [...about, drive.imageUrls(file, 1200)[0]!], { timeout: 30_000 })
      const [width, height] = stdout.trim().split(',').map(Number)
      if (!width || !height) throw new Error('It has no picture.')
      Object.assign(file, { width, height })
      console.log(`The shape of ${file.fileId}: ${width} x ${height}.`)
    } catch (e) {
      console.log(`Nobody knows the shape of ${file.fileId}: ${why(e)}`)
    }
  }
}

/**
 * The path within the site of each picture that came from a video, named by `stillOf`: for every cover that
 * someone chose, and for each video that Google has no good picture of.
 */
export async function stillsFor(files: readonly MediaRef[]): Promise<Record<string, string>> {
  await mkdir(`public/${shelf}`, { recursive: true })
  const videos = [...new Map(files.filter((f) => f.type === 'video').map((f) => [stillOf(f), f])).values()]
  const found: Record<string, string> = {}
  const next = async (): Promise<void> => {
    const video = videos.shift()
    if (!video) return
    const { fileId, moment } = video
    /** Whether the site has this picture now. */
    const keep = async (name: string, make: () => Promise<Uint8Array>) => {
      const path = `${shelf}/${name}.jpg`
      try {
        const old = await kept(path).catch(() => undefined)
        await writeFile(`public/${path}`, old ?? (await make()))
        found[name] = path
        console.log(`A picture from the video ${name}: ${old ? 'kept' : 'new'}.`)
        return true
      } catch (e) {
        console.log(`No picture from the video ${name}: ${why(e)}`)
        return false
      }
    }
    if (moment === undefined || !(await keep(stillOf(video), () => takeAt(drive.fileUrl(video), moment)))) {
      const googles = await grey(drive.imageUrls(video, 128)[0]!).catch(() => undefined)
      if (!googles || isFlat(googles)) await keep(fileId, () => take(video))
    }
    return next()
  }
  await Promise.all([next(), next(), next()])
  return found
}
