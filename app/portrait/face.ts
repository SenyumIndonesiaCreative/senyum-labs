/** Finds faces in a photo. All places are fractions of the photo's width and height. */
import { run, type Net } from './net'

export interface Face {
  /** How sure the model is, 0 to 1. */
  sure: number
  x: number
  y: number
  w: number
  h: number
  /** The eyes, first the one on the left of the photo. */
  eyes: [[number, number], [number, number]]
}

/** The size of the square picture the model looks at. */
export const LOOK = 128

/** Where the model looks: a grid of 16 by 16 with two guesses each, then one of 8 by 8 with six. */
const spots = [
  [16, 2],
  [8, 6],
].flatMap(([grid, guesses]) =>
  Array.from({ length: grid! * grid! * guesses! }, (_, i) => {
    const cell = Math.floor(i / guesses!)
    return [((cell % grid!) + 0.5) / grid!, (Math.floor(cell / grid!) + 0.5) / grid!] as const
  }),
)

const overlap = (a: Face, b: Face) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  const both = Math.max(0, w) * Math.max(0, h)
  return both / Math.min(a.w * a.h, b.w * b.h)
}

/** `pixels` is a square colour picture of LOOK by LOOK. Returns the surest face first. */
export function findFaces(net: Net, pixels: Uint8ClampedArray): Face[] {
  const input = new Float32Array(LOOK * LOOK * 3)
  for (let i = 0, j = 0; i < pixels.length; i += 4) {
    for (let c = 0; c < 3; c++) input[j++] = pixels[i + c]! / 127.5 - 1
  }
  const outputs = run(net, input)
  const scores = outputs.find((o) => o.length === spots.length)!
  const places = outputs.find((o) => o.length !== spots.length)!
  const all: Face[] = []
  scores.forEach((score, i) => {
    const sure = 1 / (1 + Math.exp(-score))
    if (sure < 0.5) return
    const at = (k: number) => places[i * 16 + k]! / LOOK
    const [cx, cy] = spots[i]!
    const eye = (k: number): [number, number] => [cx + at(k), cy + at(k + 1)]
    const eyes = [eye(4), eye(6)].sort((a, b) => a[0] - b[0]) as Face['eyes']
    all.push({ sure, x: cx + at(0) - at(2) / 2, y: cy + at(1) - at(3) / 2, w: at(2), h: at(3), eyes })
  })
  // Several guesses land on the same face. Only the surest one stays.
  return all
    .sort((a, b) => b.sure - a.sure)
    .reduce<Face[]>((kept, f) => (kept.some((k) => overlap(k, f) > 0.3) ? kept : [...kept, f]), [])
}
