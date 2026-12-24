/**
 * Runs the two small models that find a face and a person in a photo, right here
 * in the browser. They need so few kinds of steps that this file replaces a
 * library of several megabytes, and nothing about the photo or its use can be
 * sent anywhere. The files come from `scripts/models/convert.py`.
 */
type Tensor = { shape: number[]; data: Float32Array }

interface Step {
  op: string
  in: number[]
  out: number
  shape: number[]
  stride?: [number, number]
  size?: [number, number]
  same?: boolean
  pad?: [number, number][]
}
interface Description {
  input: number
  /** 1, height, width, channels */
  size: [number, number, number, number]
  outputs: number[]
  consts: Record<string, { shape: number[]; at: number }>
  ops: Step[]
}
export interface Net extends Omit<Description, 'consts'> {
  consts: Map<number, Tensor>
}

/** Weights are kept as 16-bit floats, which not every browser can read by itself. */
function widen(half: Uint16Array): Float32Array {
  return Float32Array.from(half, (h) => {
    const sign = h & 0x8000 ? -1 : 1
    const power = (h >> 10) & 31
    const rest = h & 1023
    return sign * (power ? 2 ** (power - 15) * (1 + rest / 1024) : 2 ** -14 * (rest / 1024))
  })
}

export function readNet(file: ArrayBuffer): Net {
  const length = new DataView(file).getUint32(0, true)
  const { consts, ...rest } = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, length))) as Description
  const weights = widen(new Uint16Array(file, 4 + length))
  return {
    ...rest,
    consts: new Map(
      Object.entries(consts).map(([id, { shape, at }]) => [
        Number(id),
        { shape, data: weights.subarray(at, at + shape.reduce((a, b) => a * b, 1)) },
      ]),
    ),
  }
}

/** How much empty space goes before a picture, so that it keeps its size. */
const before = (step: Step, from: number, to: number, size: number, stride: number) =>
  step.same ? Math.max(0, (to - 1) * stride + size - from) >> 1 : 0

function convolve(step: Step, x: Tensor, w: Tensor, bias: Tensor | undefined, out: Float32Array) {
  const [, H, W, C] = x.shape as [number, number, number, number]
  const [, h, wide, n] = step.shape as [number, number, number, number]
  const [, kh, kw] = w.shape as [number, number, number, number]
  const [sy, sx] = step.stride!
  const each = step.op === 'DEPTHWISE_CONV_2D'
  const top = before(step, H, h, kh, sy)
  const left = before(step, W, wide, kw, sx)
  const from = x.data
  const k = w.data
  const add = bias?.data
  for (let i = 0; i < h; i++) {
    const y0 = i * sy - top
    const ky0 = Math.max(0, -y0)
    const ky1 = Math.min(kh, H - y0)
    for (let j = 0; j < wide; j++) {
      const x0 = j * sx - left
      const kx0 = Math.max(0, -x0)
      const kx1 = Math.min(kw, W - x0)
      const at = (i * wide + j) * n
      for (let c = 0; c < n; c++) {
        let sum = add ? add[c]! : 0
        for (let ky = ky0; ky < ky1; ky++) {
          for (let kx = kx0; kx < kx1; kx++) {
            const p = ((y0 + ky) * W + x0 + kx) * C
            if (each) sum += from[p + c]! * k[(ky * kw + kx) * n + c]!
            else {
              const q = ((c * kh + ky) * kw + kx) * C
              for (let d = 0; d < C; d++) sum += from[p + d]! * k[q + d]!
            }
          }
        }
        out[at + c] = sum
      }
    }
  }
}

/** Doubles a picture: every pixel paints a square of two by two. */
function unfold(step: Step, x: Tensor, w: Tensor, bias: Tensor, out: Float32Array) {
  const [, h, wide, n] = step.shape as [number, number, number, number]
  const [, , W, C] = x.shape as [number, number, number, number]
  for (let i = 0; i < h; i++) {
    for (let j = 0; j < wide; j++) {
      const p = ((i >> 1) * W + (j >> 1)) * C
      for (let c = 0; c < n; c++) {
        const q = ((c * 2 + (i & 1)) * 2 + (j & 1)) * C
        let sum = bias.data[c]!
        for (let d = 0; d < C; d++) sum += x.data[p + d]! * w.data[q + d]!
        out[(i * wide + j) * n + c] = sum
      }
    }
  }
}

function pool(step: Step, x: Tensor, out: Float32Array) {
  const [, H, W, C] = x.shape as [number, number, number, number]
  const [, h, wide] = step.shape as [number, number, number, number]
  const [kh, kw] = step.size!
  const [sy, sx] = step.stride!
  const most = step.op === 'MAX_POOL_2D'
  for (let i = 0; i < h; i++) {
    for (let j = 0; j < wide; j++) {
      for (let c = 0; c < C; c++) {
        let all = most ? -Infinity : 0
        for (let y = i * sy; y < Math.min(H, i * sy + kh); y++) {
          for (let z = j * sx; z < Math.min(W, j * sx + kw); z++) {
            const v = x.data[(y * W + z) * C + c]!
            all = most ? Math.max(all, v) : all + v
          }
        }
        out[(i * wide + j) * C + c] = most ? all : all / (kh * kw)
      }
    }
  }
}

function grow(step: Step, x: Tensor, out: Float32Array) {
  const [, H, W, C] = x.shape as [number, number, number, number]
  const [h, wide] = step.size!
  for (let i = 0; i < h; i++) {
    const y = Math.max(0, ((i + 0.5) * H) / h - 0.5)
    const y0 = Math.floor(y)
    const y1 = Math.min(H - 1, y0 + 1)
    for (let j = 0; j < wide; j++) {
      const z = Math.max(0, ((j + 0.5) * W) / wide - 0.5)
      const z0 = Math.floor(z)
      const z1 = Math.min(W - 1, z0 + 1)
      for (let c = 0; c < C; c++) {
        const v = (a: number, b: number) => x.data[(a * W + b) * C + c]!
        const upper = v(y0, z0) + (v(y0, z1) - v(y0, z0)) * (z - z0)
        const lower = v(y1, z0) + (v(y1, z1) - v(y1, z0)) * (z - z0)
        out[(i * wide + j) * C + c] = upper + (lower - upper) * (y - y0)
      }
    }
  }
}

/** Adds or multiplies. The second may be one value per channel for the whole picture. */
function combine(step: Step, a: Tensor, b: Tensor, out: Float32Array) {
  const small = b.data.length
  const same = small === a.data.length
  const times = step.op === 'MUL'
  for (let i = 0; i < out.length; i++) {
    const v = b.data[same ? i : i % small]!
    out[i] = times ? a.data[i]! * v : a.data[i]! + v
  }
}

/** Runs all steps. The input is one picture as numbers, row by row. */
export function run(net: Net, input: Float32Array): Float32Array[] {
  const all = new Map(net.consts)
  all.set(net.input, { shape: net.size, data: input })
  const lastUse = new Map(net.ops.flatMap((step, i) => step.in.map((id) => [id, i] as const)))
  net.ops.forEach((step, i) => {
    const [x, w, bias] = step.in.map((id) => all.get(id)!) as [Tensor, Tensor, Tensor]
    const out = step.op === 'RESHAPE' ? x.data : new Float32Array(step.shape.reduce((a, b) => a * b, 1))
    switch (step.op) {
      case 'CONV_2D':
      case 'DEPTHWISE_CONV_2D':
        convolve(step, x, w, bias, out)
        break
      case 'Convolution2DTransposeBias':
        unfold(step, x, w, bias, out)
        break
      case 'AVERAGE_POOL_2D':
      case 'MAX_POOL_2D':
        pool(step, x, out)
        break
      case 'RESIZE_BILINEAR':
        grow(step, x, out)
        break
      case 'ADD':
      case 'MUL':
        if (x.data.length < w.data.length) combine(step, w, x, out)
        else combine(step, x, w, out)
        break
      case 'RELU':
        for (let j = 0; j < out.length; j++) out[j] = Math.max(0, x.data[j]!)
        break
      case 'HARD_SWISH':
        for (let j = 0; j < out.length; j++) {
          const v = x.data[j]!
          out[j] = (v * Math.min(6, Math.max(0, v + 3))) / 6
        }
        break
      case 'LOGISTIC':
        for (let j = 0; j < out.length; j++) out[j] = 1 / (1 + Math.exp(-x.data[j]!))
        break
      case 'PAD': {
        // Only ever adds empty channels.
        const from = x.shape.at(-1)!
        const to = step.shape.at(-1)!
        for (let j = 0, k = 0; j < x.data.length; j += from, k += to) out.set(x.data.subarray(j, j + from), k)
        break
      }
      case 'CONCATENATION':
        out.set(x.data)
        out.set(w.data, x.data.length)
        break
      case 'RESHAPE':
        break
      default:
        throw new Error(`This model needs a step that isn't here: ${step.op}`)
    }
    all.set(step.out, { shape: step.shape, data: out })
    // Phones have little memory, so everything goes as soon as nobody needs it.
    for (const id of step.in) if (lastUse.get(id) === i && !net.outputs.includes(id)) all.delete(id)
  })
  return net.outputs.map((id) => all.get(id)!.data)
}
