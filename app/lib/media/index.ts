import { drive } from './drive'
import { portraitOf, sample, samples } from './sample'
import type { MediaProvider, MediaRef } from './types'

const providers: Record<string, MediaProvider> = { [drive.id]: drive, [samples.id]: samples }

export function providerFor(ref: MediaRef): MediaProvider {
  const provider = providers[ref.provider]
  if (!provider) throw new Error(`Unknown media provider: ${ref.provider}`)
  return provider
}

const known = new WeakMap<MediaRef, readonly string[]>()

/** Addresses to try for a picture, best first. The same list is returned every time. */
export function picture(ref: MediaRef): readonly string[] {
  let urls = known.get(ref)
  if (!urls) known.set(ref, (urls = providerFor(ref).imageUrls(ref, 1200)))
  return urls
}

export { drive, portraitOf, sample }
export type { Portrait } from './sample'
export type * from './types'
