import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { readNet, run } from '~/portrait/net'
import expected from './portrait-models.json'

const load = (name: string) => {
  const file = readFileSync(`public/models/${name}.bin`)
  return readNet(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer)
}

describe('the models behind the portrait', () => {
  // The numbers in the file come from Google's own runtime, for the same picture.
  it.each([
    ['person', 0],
    ['face', -1],
  ] as const)('%s gives the same answers as the original', (name, least) => {
    const net = load(name)
    const [, h, w, c] = net.size
    // A tiny grey portrait, blown up to the size the model wants.
    const tiny = Buffer.from(expected.picture, 'base64')
    const picture = Float32Array.from({ length: h * w * c }, (_, k) => {
      const at = Math.floor(k / c)
      const v = tiny[Math.floor((Math.floor(at / w) * 64) / h) * 64 + Math.floor(((at % w) * 64) / w)]! / 255
      return least ? v * 2 - 1 : v
    })
    const outputs = run(net, picture)
    outputs.forEach((out, i) => {
      const every = Math.max(1, Math.floor(out.length / 101))
      expected[name][i]!.forEach((v, j) => expect(out[j * every]).toBeCloseTo(v, 1))
    })
  })
})
