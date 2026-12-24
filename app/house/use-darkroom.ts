import { useEffect, useRef, useState } from 'react'
import type { Portrait } from '~/lib/media'
import {
  addressesOf,
  drawPortrait,
  fit,
  PhotoError,
  readPhoto,
  type Finished,
  type Frame,
  type Hint,
  type Photo,
  type PhotoProblem,
} from '~/portrait'

/** How many times larger or smaller the face can be than what suits it. */
const ZOOM = 1.7

export interface Look {
  /** The middle of the frame, in pixels of the photo. */
  x: number
  y: number
  /** -1 to 1. At 0 the face has its usual size. */
  size: number
  /** -1 to 1. At 0 the light is what the photo asks for. */
  light: number
}
export interface Print {
  portrait: Portrait
  finished: Finished
}

const frameOf = ({ best, image }: Photo, { x, y, size }: Look): Frame => {
  const side = best.side * ZOOM ** -size
  const { side: s } = fit({ side, x: 0, y: 0 }, image)
  return fit({ side, x: x - s / 2, y: y - s / 2 }, image)
}

/** Where a photo becomes a portrait. Everything happens on this device. */
export function useDarkroom() {
  const [photo, setPhoto] = useState<Photo>()
  const [look, setLook] = useState<Look>({ x: 0, y: 0, size: 0, light: 0 })
  const [print, setPrint] = useState<Print>()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<PhotoProblem>()
  const [hint, setHint] = useState<Hint>()
  /** Only the newest request counts. */
  const turn = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const releases = useRef<(() => void)[]>([])

  const begin = () => {
    clearTimeout(timer.current)
    return ++turn.current
  }
  // Addresses stay good for as long as the page is open, because the lines may ask for them again.
  useEffect(
    () => () => {
      begin()
      releases.current.forEach((release) => release())
      releases.current = []
    },
    [],
  )

  const fail = (mine: number, e: unknown) => {
    if (mine !== turn.current) return
    setProblem(e instanceof PhotoError ? e.problem : 'failed')
    setBusy(false)
  }

  const develop = async (mine: number, of: Photo, l: Look) => {
    try {
      const finished = await drawPortrait(of, frameOf(of, l), l.light)
      if (mine !== turn.current) return
      const { release, ...portrait } = addressesOf(finished)
      releases.current.push(release)
      setPrint({ portrait, finished })
      setHint(finished.hint)
      setBusy(false)
    } catch (e) {
      // An earlier portrait may not hang in the place of this one.
      if (mine === turn.current) setPrint(undefined)
      fail(mine, e)
    }
  }

  const choose = async (file: Blob) => {
    const mine = begin()
    setBusy(true)
    setProblem(undefined)
    setHint(undefined)
    try {
      const found = await readPhoto(file)
      if (mine !== turn.current) return
      const { x, y, side } = found.best
      const start = { x: x + side / 2, y: y + side / 2, size: 0, light: 0 }
      setPhoto(found)
      setLook(start)
      await develop(mine, found, start)
    } catch (e) {
      fail(mine, e)
    }
  }

  const change = (next: Partial<Look>) => {
    if (!photo) return
    const mine = begin()
    const wanted = { ...look, ...next }
    // The middle stays where the photo has something to show.
    const f = frameOf(photo, wanted)
    const l = { ...wanted, x: f.x + f.side / 2, y: f.y + f.side / 2 }
    setLook(l)
    setProblem(undefined)
    setBusy(true)
    // Drawing waits for a moment of rest.
    timer.current = setTimeout(() => void develop(mine, photo, l), 260)
  }

  /** The portrait hangs, so the photo can go. */
  const putAway = () => {
    begin()
    setPhoto(undefined)
    setPrint(undefined)
    setBusy(false)
    setHint(undefined)
    setProblem(undefined)
  }

  return { photo, frame: photo && frameOf(photo, look), look, print, busy, problem, hint, choose, change, putAway }
}
export type Darkroom = ReturnType<typeof useDarkroom>
