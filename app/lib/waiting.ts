import { useEffect } from 'react'

/** A wait shows only after this long, so that quick things don't flicker. In milliseconds. */
const PATIENCE = 500

let waits = 0
let shown = false
let soon: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<(on: boolean) => void>()
const tell = (on: boolean) => {
  if (on === shown) return
  shown = on
  listeners.forEach((l) => l(on))
}

/** Says that something is on its way. Returns how to say that it is there. */
export function hold(): () => void {
  if (!waits++) soon = setTimeout(tell, PATIENCE, true)
  let held = true
  return () => {
    if (!held) return
    held = false
    if (--waits) return
    clearTimeout(soon)
    tell(false)
  }
}

/** The logo in the header shows the wait for as long as `on` is true. */
export function useWait(on: boolean) {
  useEffect(() => (on ? hold() : undefined), [on])
}

/** Calls back when a wait begins to show, and when it is over. */
export function onWait(listener: (on: boolean) => void): () => void {
  listeners.add(listener)
  if (shown) listener(true)
  return () => void listeners.delete(listener)
}
