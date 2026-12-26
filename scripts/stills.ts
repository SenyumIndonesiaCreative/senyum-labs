// Google picks the picture of a video, and often that is its first moment: black.
// Then this takes one from the middle of the video and keeps it with the site,
// next to the portraits. The video itself stays in Google Drive.
//
// It never stops the build. Without a picture, the site draws its own lines.
import { execFile } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { drive } from '../app/lib/media/drive.ts'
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

/** The picture that the site already has from an earlier build, so that a video is only opened once. */
async function kept(path: string): Promise<Uint8Array | undefined> {
  const answer = await fetch(siteOrigin + basePath + path, { signal: AbortSignal.timeout(20_000) })
  return answer.ok && answer.headers.get('content-type') === 'image/jpeg'
    ? new Uint8Array(await answer.arrayBuffer())
    : undefined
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
  // At most 1200 wide and 1920 high, and never larger than the video.
  const fit = "scale='min(1200,iw)':'min(1920,ih)':force_original_aspect_ratio=decrease,format=yuvj420p"
  return new Uint8Array(await picture(from, MOMENTS[one]! * length, '-vf', fit, '-q:v', '4', '-f', 'mjpeg'))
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

/** The path of its own picture within the site, for each video that Google has no good picture of. */
export async function stillsFor(files: readonly MediaRef[]): Promise<Record<string, string>> {
  await mkdir(`public/${shelf}`, { recursive: true })
  const videos = [...new Map(files.filter((f) => f.type === 'video').map((f) => [f.fileId, f])).values()]
  const found: Record<string, string> = {}
  const next = async (): Promise<void> => {
    const video = videos.shift()
    if (!video) return
    const path = `${shelf}/${video.fileId}.jpg`
    try {
      const googles = await grey(drive.imageUrls(video, 128)[0]!).catch(() => undefined)
      if (!googles || isFlat(googles)) {
        const old = await kept(path).catch(() => undefined)
        await writeFile(`public/${path}`, old ?? (await take(video)))
        found[video.fileId] = path
        console.log(`A picture from the video ${video.fileId}: ${old ? 'kept' : 'new'}.`)
      }
    } catch (e) {
      console.log(`No picture from the video ${video.fileId}: ${why(e)}`)
    }
    return next()
  }
  await Promise.all([next(), next(), next()])
  return found
}
