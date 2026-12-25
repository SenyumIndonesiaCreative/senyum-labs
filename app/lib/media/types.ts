export type MediaType = 'photo' | 'video' | 'gif' | 'audio' | 'other'

/** What gets stored for each attachment. Preview addresses are never stored. */
export interface MediaRef {
  provider: string
  fileId: string
  originalUrl: string
  type: MediaType
  /** Drive adds this to links of some older files. */
  resourceKey?: string
  /** In pixels, when Google knows. The wall crops every picture, a post shows it whole. */
  width?: number
  height?: number
  /** True when there is no picture of it, such as a sound. */
  plain?: true
}

export type LinkProblem = 'empty' | 'not-supported' | 'folder' | 'google-doc' | 'no-file-id'

export type ParseResult =
  | { ok: true; fileId: string; resourceKey?: string }
  | { ok: false; problem: LinkProblem }

/**
 * Everything the site needs from a media host. Moving to a CDN later means
 * writing another one of these, not changing posts.
 */
export interface MediaProvider {
  id: string
  parse(input: string): ParseResult
  /** Candidate image addresses, best first. */
  imageUrls(ref: MediaRef, width: number): string[]
  embedUrl(ref: MediaRef): string
  /** How wide its player has to be laid out for a place of this size, so that every button is in sight. */
  playerWidth(width: number, height: number, touch: boolean): number
  externalUrl(ref: MediaRef): string
  /** The file itself. A browser may not show it, so only the build asks for it. */
  fileUrl(ref: MediaRef): string
}
