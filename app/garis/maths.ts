export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, m: number) => a + (b - a) * m
/** 0 before a, 1 after b, eased in between. */
export const span = (v: number, a: number, b: number) => {
  const x = clamp((v - a) / (b - a))
  return x * x * (3 - 2 * x)
}
