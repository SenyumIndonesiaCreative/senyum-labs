/** Does the heavy work beside the page, so nothing on it stutters. */
import { findFaces, type Face } from './face'
import { makePortrait, type Made } from './make'
import { readNet, type Net } from './net'

export type Job =
  | { id: number; do: 'find'; pixels: Uint8ClampedArray }
  | { id: number; do: 'make'; pixels: Uint8ClampedArray; light: number }
export type Answer = { id: number } & ({ faces: Face[] } | { made: Made } | { problem: string })

const nets = new Map<string, Promise<Net>>()
const net = (name: 'face' | 'person') => {
  let it = nets.get(name)
  if (!it) {
    it = fetch(`${import.meta.env.BASE_URL}models/${name}.bin`)
      .then((answer) => {
        if (!answer.ok) throw new Error(`${answer.status} for ${name}`)
        return answer.arrayBuffer()
      })
      .then(readNet)
    // A failed download may be tried again.
    it.catch(() => nets.delete(name))
    nets.set(name, it)
  }
  return it
}

addEventListener('message', async ({ data }: MessageEvent<Job>) => {
  const answer = (a: Answer) => postMessage(a)
  try {
    if (data.do === 'find') answer({ id: data.id, faces: findFaces(await net('face'), data.pixels) })
    else answer({ id: data.id, made: makePortrait(await net('person'), data.pixels, data.light) })
  } catch (e) {
    answer({ id: data.id, problem: String(e) })
  }
})
