/**
 * Turns the pixels of a photo into the two small pictures the lines need: the
 * person in greys on white, and their relief, which says where the lines rise.
 * Everything here is plain arithmetic, so it runs in a worker and in tests.
 */
import { run, type Net } from './net'

/** Sides of the grey picture and of the relief. The drawings read them at these sizes. */
export const TONE = 512
export const RELIEF = 256
/** The size the person model looks at. */
const LOOK = 256

export interface Made {
  /** One value per pixel, TONE by TONE. */
  tone: Uint8ClampedArray
  /** Height and outline, one after the other, RELIEF by RELIEF each. */
  height: Uint8ClampedArray
  outline: Uint8ClampedArray
  /** How much of the frame the person fills, 0 to 1. */
  fills: number
  /** How different the lightest and darkest parts of the person are, 0 to 1. */
  contrast: number
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

/** One soft pass over all rows or columns, in a time that doesn't depend on how soft it is. */
function smear(from: Float32Array, w: number, h: number, r: number, across: boolean): Float32Array {
  const out = new Float32Array(from.length)
  const [lines, length, step, next] = across ? [h, w, 1, w] : [w, h, w, 1]
  const n = 2 * r + 1
  for (let l = 0; l < lines; l++) {
    const at = (i: number) => from[l * next + clamp(i, 0, length - 1) * step]!
    let sum = 0
    for (let i = -r; i <= r; i++) sum += at(i)
    for (let i = 0; i < length; i++) {
      out[l * next + i * step] = sum / n
      sum += at(i + r + 1) - at(i - r)
    }
  }
  return out
}

/** Three plain passes are as good as a real Gaussian blur here. */
export function blur(from: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2))
  let out = from
  for (let i = 0; i < 3; i++) out = smear(smear(out, w, h, r, true), w, h, r, false)
  return out
}

const box = (from: Float32Array, w: number, h: number, r: number) => smear(smear(from, w, h, r, true), w, h, r, false)

/** Changes the size of a picture smoothly. */
export function resize(from: Float32Array, a: number, b: number): Float32Array {
  // Going down, blur first, or fine detail turns into noise.
  const source = b < a ? box(from, a, a, Math.max(1, Math.round(a / b / 2))) : from
  const out = new Float32Array(b * b)
  const places = Array.from({ length: b }, (_, i) => {
    const v = clamp(((i + 0.5) * a) / b - 0.5, 0, a - 1)
    const v0 = Math.min(a - 2, Math.floor(v))
    return [v0, v - v0] as const
  })
  places.forEach(([y, fy], i) =>
    places.forEach(([x, fx], j) => {
      const p = y * a + x
      const upper = source[p]! * (1 - fx) + source[p + 1]! * fx
      const lower = source[p + a]! * (1 - fx) + source[p + a + 1]! * fx
      out[i * b + j] = upper * (1 - fy) + lower * fy
    }),
  )
  return out
}

/**
 * Makes a rough outline follow the edges in the photo, down to locks of hair.
 * This is He, Sun and Tang's guided filter.
 */
function follow(rough: Float32Array, photo: Float32Array, size: number, r: number, strict: number): Float32Array {
  const soft = (f: (i: number) => number) => box(Float32Array.from(rough, (_, i) => f(i)), size, size, r)
  const m = soft((i) => rough[i]!)
  const p = soft((i) => photo[i]!)
  const mp = soft((i) => rough[i]! * photo[i]!)
  const pp = soft((i) => photo[i]! ** 2)
  const a = Float32Array.from(m, (_, i) => (mp[i]! - m[i]! * p[i]!) / (pp[i]! - p[i]! ** 2 + strict))
  const b = Float32Array.from(m, (_, i) => m[i]! - a[i]! * p[i]!)
  const [sa, sb] = [box(a, size, size, r), box(b, size, size, r)]
  return Float32Array.from(rough, (_, i) => clamp(sa[i]! * photo[i]! + sb[i]!))
}

/** Keeps the largest piece, so nobody else's shoulder or a poster stays in the picture, and fills its holes. */
export function onePerson(mask: Uint8Array, size: number): Uint8Array {
  const pieces = (wanted: number) => {
    const label = new Int32Array(mask.length)
    const found: { count: number; edge: boolean }[] = []
    const queue = new Int32Array(mask.length)
    for (let s = 0; s < mask.length; s++) {
      if (mask[s] !== wanted || label[s]) continue
      const id = found.length + 1
      const piece = { count: 0, edge: false }
      let end = 0
      queue[end++] = s
      label[s] = id
      while (piece.count < end) {
        const p = queue[piece.count++]!
        const x = p % size
        const y = (p - x) / size
        if (!x || !y || x === size - 1 || y === size - 1) piece.edge = true
        const near = [x && p - 1, x < size - 1 && p + 1, y && p - size, y < size - 1 && p + size]
        for (const q of near) {
          if (q === false || (q === 0 && p !== 1 && p !== size) || mask[q] !== wanted || label[q]) continue
          label[q] = id
          queue[end++] = q
        }
      }
      found.push(piece)
    }
    return { label, found }
  }
  const people = pieces(1)
  const largest = people.found.reduce((best, p, i) => (p.count > (people.found[best]?.count ?? 0) ? i : best), 0) + 1
  const around = pieces(0)
  return mask.map((v, i) =>
    v ? Number(people.label[i] === largest) : Number(!around.found[around.label[i]! - 1]!.edge),
  )
}

/** How far every pixel is from the nearest one outside, in pixels. After Felzenszwalb and Huttenlocher. */
export function distance(mask: Uint8Array, w: number, h: number): Float32Array {
  const far = 1e9
  const out = Float32Array.from(mask, (v) => (v ? far : 0))
  const pass = (length: number, get: (i: number) => number, set: (i: number, v: number) => void) => {
    const f = Float64Array.from({ length }, (_, i) => get(i))
    const v = new Int32Array(length)
    const z = new Float64Array(length + 1)
    let k = 0
    z[0] = -Infinity
    z[1] = Infinity
    const meet = (q: number, p: number) => (f[q]! + q * q - f[p]! - p * p) / (2 * q - 2 * p)
    for (let q = 1; q < length; q++) {
      let s = meet(q, v[k]!)
      while (s <= z[k]!) s = meet(q, v[--k]!)
      v[++k] = q
      z[k] = s
      z[k + 1] = Infinity
    }
    k = 0
    for (let q = 0; q < length; q++) {
      while (z[k + 1]! < q) k++
      set(q, (q - v[k]!) ** 2 + f[v[k]!]!)
    }
  }
  for (let x = 0; x < w; x++) pass(h, (i) => out[i * w + x]!, (i, v) => (out[i * w + x] = v))
  for (let y = 0; y < h; y++) pass(w, (i) => out[y * w + i]!, (i, v) => (out[y * w + i] = v))
  return out.map(Math.sqrt)
}

/** The person rises like a soft hill: highest in the middle, flat at the outline. */
function hill(mask: Uint8Array, size: number): Float32Array {
  // Shoulders go on outside the frame, so the frame's edge is not an outline.
  const side = Math.round(size * 0.19)
  const below = Math.round(size * 0.38)
  const w = size + 2 * side
  const h = size + below
  const wide = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      wide[y * w + x] = mask[Math.min(size - 1, y) * size + clamp(x - side, 0, size - 1)]!
    }
  }
  const d = distance(wide, w, h)
  return Float32Array.from({ length: size * size }, (_, i) => {
    const v = clamp(d[Math.floor(i / size) * w + (i % size) + side]! / (size * 0.3))
    return Math.sqrt(v * (2 - v))
  })
}

/** The value below which a share of the person's pixels lies. */
function share(tone: Float32Array, mask: Float32Array, at: number): number {
  const count = new Uint32Array(256)
  let all = 0
  tone.forEach((v, i) => {
    if (mask[i]! < 0.6) return
    count[Math.round(clamp(v) * 255)]!++
    all++
  })
  let seen = 0
  for (let v = 0; v < 256; v++) if ((seen += count[v]!) >= all * at) return v / 255
  return 1
}

const bytes = (from: Float32Array) => Uint8ClampedArray.from(from, (v) => v * 255)

/**
 * `pixels` is the chosen part of the photo in colour, TONE by TONE. Pixels with
 * no opacity lie outside the photo. `light` goes from -1, darker, to 1, lighter.
 */
export function makePortrait(net: Net, pixels: Uint8ClampedArray, light = 0): Made {
  const N = TONE
  const grey = new Float32Array(N * N)
  const inside = new Float32Array(N * N)
  const colours = [0, 1, 2].map(() => new Float32Array(N * N))
  for (let i = 0; i < grey.length; i++) {
    inside[i] = pixels[i * 4 + 3]! > 127 ? 1 : 0
    colours.forEach((c, k) => (c[i] = inside[i] ? pixels[i * 4 + k]! / 255 : 0.8))
    grey[i] = colours[0]![i]! * 0.3 + colours[1]![i]! * 0.59 + colours[2]![i]! * 0.11
  }

  const small = colours.map((c) => resize(c, N, LOOK))
  const input = Float32Array.from({ length: LOOK * LOOK * 3 }, (_, i) => small[i % 3]![Math.floor(i / 3)]!)
  const [seen] = run(net, input) as [Float32Array]
  const whole = onePerson(
    Uint8Array.from(seen, (v) => Number(v > 0.5)),
    LOOK,
  )
  // Within the outline there are no holes, and nobody else around it.
  const near = blur(Float32Array.from(whole), LOOK, LOOK, 3)
  const clean = seen.map((v, i) => (whole[i] ? Math.max(v, near[i]! > 0.9 ? 1 : v) : near[i]! > 0.05 ? v : 0))
  const fine = follow(resize(clean, LOOK, N), grey, N, 7, 0.0008)
  const mask = fine.map((v, i) => clamp((v - 0.12) / 0.76) * inside[i]!)

  // Everyone gets the full range from black to white, whatever the light in their photo was.
  const [dark, bright] = [share(grey, mask, 0.015), share(grey, mask, 0.985)]
  const contrast = bright - dark
  const bend = 2 ** (-light * 0.9)
  const level = grey.map((v) => clamp((v - dark) / Math.max(0.12, contrast)) ** bend)
  // Outside the person counts as their own brightness, or a white wall would leave a halo.
  const filled = level.map((v, i) => v * mask[i]!)
  const around = (sigma: number) => {
    const sum = blur(filled, N, N, sigma)
    const weight = blur(mask, N, N, sigma)
    return sum.map((v, i) => (weight[i]! > 0.02 ? v / weight[i]! : level[i]!))
  }
  const calmed = blur(level, N, N, 1.1)
  const [close, wide] = [around(9), around(46)]
  const tone = calmed.map((v, i) => {
    const drawn = clamp(v + 0.75 * (v - close[i]!) + 0.35 * (v - wide[i]!))
    return drawn * mask[i]! + 1 - mask[i]!
  })

  const outline = resize(mask, N, RELIEF)
  const body = Uint8Array.from(outline, (v) => Number(v > 0.5))
  const rise = hill(body, RELIEF)
  const shade = blur(resize(level, N, RELIEF), RELIEF, RELIEF, 7)
  const height = blur(
    rise.map((v, i) => 0.8 * v + 0.2 * shade[i]! * body[i]!),
    RELIEF,
    RELIEF,
    4,
  )
  return {
    tone: bytes(tone),
    height: bytes(height),
    outline: bytes(blur(Float32Array.from(body), RELIEF, RELIEF, 3)),
    fills: body.reduce((a, b) => a + b, 0) / body.length,
    contrast,
  }
}
