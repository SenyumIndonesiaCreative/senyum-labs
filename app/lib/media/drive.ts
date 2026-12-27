import type { MediaProvider, MediaRef, ParseResult } from './types'

const FILE_ID = /^[\w-]{20,}$/

function parse(input: string): ParseResult {
  const text = input.trim()
  if (!text) return { ok: false, problem: 'empty' }

  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
  } catch {
    return { ok: false, problem: 'not-supported' }
  }

  if (url.hostname === 'docs.google.com' && !url.pathname.startsWith('/uc')) {
    return { ok: false, problem: 'google-doc' }
  }
  if (url.hostname !== 'drive.google.com' && url.hostname !== 'docs.google.com') {
    return { ok: false, problem: 'not-supported' }
  }
  if (/\/folders\/|\/folderview/.test(url.pathname)) return { ok: false, problem: 'folder' }

  const fileId =
    url.pathname.match(/\/file\/(?:u\/\d+\/)?d\/([^/]+)/)?.[1] ?? url.searchParams.get('id') ?? ''
  if (!FILE_ID.test(fileId)) return { ok: false, problem: 'no-file-id' }

  const resourceKey = url.searchParams.get('resourcekey') ?? undefined
  return { ok: true, fileId, ...(resourceKey && { resourceKey }) }
}

const withKey = (url: string, ref: MediaRef) =>
  ref.resourceKey
    ? `${url}${url.includes('?') ? '&' : '?'}resourcekey=${encodeURIComponent(ref.resourceKey)}`
    : url

/** On a touch screen, an upright player has a second row of buttons up to this width, and that row needs all of it. */
const TWO_ROWS = 480
/** Otherwise there is one row. It needs 640 px, and a little more for a video of an hour. */
const ONE_ROW = 680
/** Google's player is never lower than this. In a lower place it sticks out. */
const LOWEST = 300
/** This much from the top and the bottom goes the "pop-out" button, and the whole second row. Play and the time stay. */
const CUT = 160
/**
 * The "pop-out" button in the top right corner opens the file in Google Drive. It ends 56 px from the right
 * and 52 px from the top. What covers it has a round corner, so it is a little larger.
 */
const POP_OUT = 64

export const drive: MediaProvider = {
  id: 'google-drive',
  parse,
  // Neither image address is documented by Google, so callers must expect both
  // to fail and fall back to the embed, then to the plain link.
  imageUrls: (ref, width) => [
    `https://lh3.googleusercontent.com/d/${ref.fileId}=w${width}`,
    withKey(`https://drive.google.com/thumbnail?id=${ref.fileId}&sz=w${width}`, ref),
  ],
  // It is only asked for when a video or a sound should start, so it starts right away instead of waiting for a second tap.
  embedUrl: (ref) =>
    withKey(`https://drive.google.com/file/d/${ref.fileId}/preview${ref.type === 'video' || ref.type === 'audio' ? '?autoplay=1' : ''}`, ref),
  // Measured in Google's own player on 2026-12-26. See "Google Drive" in docs/02-architecture.md.
  playerSize: ({ width, height }, touch, trim) => {
    const at = (wide: number, more = 0) => ({
      width: wide,
      height: Math.round((wide * height) / width) + more,
      wayOut: more ? 0 : POP_OUT,
    })
    if (touch && trim && width < ONE_ROW) {
      const tall = at(TWO_ROWS, 2 * CUT)
      // Only an upright player has the second row that is cut off here.
      if (tall.height >= tall.width) return tall
    }
    if (touch && height >= width) return at(width < ONE_ROW ? TWO_ROWS : width)
    const least = Math.ceil((LOWEST * width) / height)
    return at(Math.max(least, touch && width < ONE_ROW ? TWO_ROWS : ONE_ROW, width < ONE_ROW ? 0 : width))
  },
  externalUrl: (ref) => withKey(`https://drive.google.com/file/d/${ref.fileId}/view`, ref),
  // `confirm` answers Google's "this file is too large to scan for viruses" ahead of time.
  fileUrl: (ref) =>
    withKey(`https://drive.usercontent.google.com/download?id=${ref.fileId}&export=download&confirm=t`, ref),
  // Google wants a resource key in a header here, and a <video> can't send any.
  filmUrl: (ref, key) =>
    ref.resourceKey
      ? undefined
      : `https://www.googleapis.com/drive/v3/files/${ref.fileId}?alt=media&supportsAllDrives=true&key=${encodeURIComponent(key)}`,
}
