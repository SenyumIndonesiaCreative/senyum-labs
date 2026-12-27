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
  playerSize: (place) => ({ ...place, wayOut: 0 }),
  externalUrl: (ref) => address(ref.fileId),
  fileUrl: (ref) => address(ref.fileId),
  filmUrl: () => undefined,
}

/** What the lines need to draw a person: their photo, and its relief, which says where the lines rise and fall. */
export interface Portrait {
  photo: string
  relief: string
}

/** Real people bring their own portrait. Those of the sample people are kept with the site. */
export const portraitOf = ({ username, portrait }: { username: string; portrait?: Portrait }): Portrait =>
  portrait ?? {
    photo: address(`people/${username}`),
    relief: address(`people/${username}.relief`),
  }

export const sample = (name: string): MediaRef => ({
  provider: samples.id,
  fileId: name,
  originalUrl: '',
  type: 'photo',
})
