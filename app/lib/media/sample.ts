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

export const sample = (name: string): MediaRef => ({
  provider: samples.id,
  fileId: name,
  originalUrl: '',
  type: 'photo',
})
