/** The strings' voice. Silent until someone asks for it, and then for the rest of the visit. */
let ear: AudioContext | undefined
let loud = false

export const isLoud = () => loud

/** Returns whether the sound is on now; a browser may refuse. Must be called from a click. */
export function setLoud(on: boolean): boolean {
  try {
    ear ??= new AudioContext()
    void ear.resume()
    loud = on
  } catch {
    loud = false
  }
  return loud
}

/** Rings one note. force: 0 to 1. */
export function ring(note: number, force: number) {
  if (!loud || !ear) return
  const now = ear.currentTime
  const out = ear.createGain()
  out.gain.setValueAtTime(0.0001, now)
  out.gain.exponentialRampToValueAtTime(0.05 + 0.16 * force, now + 0.006)
  out.gain.exponentialRampToValueAtTime(0.0001, now + 2.4)
  out.connect(ear.destination)
  for (const [times, volume] of [
    [1, 1],
    [2.01, 0.35],
    [3.02, 0.14],
  ] as const) {
    const tone = ear.createOscillator()
    const level = ear.createGain()
    tone.frequency.value = note * times
    level.gain.value = volume
    tone.connect(level).connect(out)
    tone.start(now)
    tone.stop(now + 2.5)
  }
}
