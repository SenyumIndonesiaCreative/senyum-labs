import type { MediaProvider, MediaRef } from './types'

const address = (name: string) => `${import.meta.env.BASE_URL}samples/${name}.webp`

/**
 * Made-up pictures that are kept with the site while there are no real posts.
 * They go through the same door as Google Drive, so pages can't tell them apart.
 */
export const samples: MediaProvider = {
  id: 'sample',
  parse: () => ({ ok: false, problem: 'not-supported' }),
  imageUrls: (ref) => [address(ref.fileId)],
  embedUrl: (ref) => address(ref.fileId),
  externalUrl: (ref) => address(ref.fileId),
}

/** What the lines need to draw a person: their photo, and its relief, which says where the lines rise and fall. */
export interface Portrait {
  photo: string
  relief: string
}

/** The sample portraits are kept with the site as well. In Phase 3 they come from the profile. */
export const portraitOf = ({ username }: { username: string }): Portrait => ({
  photo: address(`people/${username}`),
  relief: address(`people/${username}.relief`),
})

export const sample = (name: string): MediaRef => ({
  provider: samples.id,
  fileId: name,
  originalUrl: '',
  type: 'photo',
})
