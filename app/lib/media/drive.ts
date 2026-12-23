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

export const drive: MediaProvider = {
  id: 'google-drive',
  parse,
  // Neither image address is documented by Google, so callers must expect both
  // to fail and fall back to the embed, then to the plain link.
  imageUrls: (ref, width) => [
    `https://lh3.googleusercontent.com/d/${ref.fileId}=w${width}`,
    withKey(`https://drive.google.com/thumbnail?id=${ref.fileId}&sz=w${width}`, ref),
  ],
  embedUrl: (ref) => withKey(`https://drive.google.com/file/d/${ref.fileId}/preview`, ref),
  externalUrl: (ref) => withKey(`https://drive.google.com/file/d/${ref.fileId}/view`, ref),
}
