import { drive } from './drive'
import type { MediaProvider, MediaRef } from './types'

const providers: Record<string, MediaProvider> = { [drive.id]: drive }

export function providerFor(ref: MediaRef): MediaProvider {
  const provider = providers[ref.provider]
  if (!provider) throw new Error(`Unknown media provider: ${ref.provider}`)
  return provider
}

export { drive }
export type * from './types'
