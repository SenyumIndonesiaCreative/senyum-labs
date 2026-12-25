/** Plays the greeting away from the page, so that it can start at once and stays smooth while the app gets ready. */
import { play, type Greeting, type Hand } from './loader'

/** The first message brings the canvas, every later one is something for the greeting to do. */
export type Order =
  ({ canvas: OffscreenCanvas } & Greeting) | { [K in keyof Hand]: { does: K; with: Parameters<Hand[K]> } }[keyof Hand]

let hand: Hand | undefined
addEventListener('message', ({ data }: MessageEvent<Order>) => {
  if ('canvas' in data) hand = play(data.canvas, data, (news) => postMessage(news))
  else (hand?.[data.does] as ((...all: unknown[]) => void) | undefined)?.(...data.with)
})
