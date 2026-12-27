export type MediaType = 'photo' | 'video' | 'gif' | 'audio' | 'other'

/** What gets stored for each attachment. Preview addresses are never stored. */
export interface MediaRef {
  provider: string
  fileId: string
  originalUrl: string
  type: MediaType
  /** Drive adds this to links of some older files. */
  resourceKey?: string
  /** In pixels, when Google knows. The wall gives it a frame of about this shape, a post shows it whole. */
  width?: number
  height?: number
  /** True when there is no picture of it, such as a sound. */
  plain?: true
  /** The moment in a video that its author chose as the cover, in thousandths of a second. Without it, the site chooses. */
  moment?: number
}

export interface Size {
  width: number
  height: number
}

export interface PlayerSize extends Size {
  /**
   * How much of the player's top right corner has to be covered, so that nobody finds a button there
   * that leads away. Counted before it is drawn smaller. 0 when that part is cut off anyway.
   */
  wayOut: number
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
  /**
   * How large its player has to be laid out for a place of this size. It is drawn smaller to fit.
   * What is higher than the place is cut off evenly above and below. That only happens with `trim`,
   * for a video that has the same shape as its place.
   */
  playerSize(place: Size, touch: boolean, trim: boolean): PlayerSize
  /** The file at the media host. Only for its author: visitors are never sent there (DPT, 2026-12-27). */
  externalUrl(ref: MediaRef): string
  /** The file itself. A browser may not show it, so only the build asks for it. */
  fileUrl(ref: MediaRef): string
  /** A video that a page may read and jump around in, with a key. Nothing when that can't be done. */
  filmUrl(ref: MediaRef, key: string): string | undefined
}
