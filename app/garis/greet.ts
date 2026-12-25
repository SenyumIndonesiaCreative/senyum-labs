/** The page's side of the greeting, which plays over it while everything gets ready. */
import type { Order } from './greeting.worker'
import { placeIn, play, type Hand, type News, type Place, type Screen } from './loader'
import { calm } from './stage'

/** The greeting that the page's first script has already begun, before the app was there. */
export interface Begun {
  worker: Worker
  canvas: HTMLCanvasElement
  screen: Screen
  brief: boolean
  /** Whatever it said while nobody was listening. */
  news: News[]
  /** The worker didn't load. */
  lost?: true
}
declare global {
  interface Window {
    greeting?: Begun
  }
}

interface Page {
  /** Skips the smile, for another page in the same visit. */
  brief: boolean
  /** The header's logo, or null when it can't be seen. */
  home: () => Element | null
  /** Called as the page takes over. `carried` means that the logo is on its way to the header. */
  open: (carried: boolean) => void
}

const screen = (): Screen => ({ w: innerWidth, h: innerHeight, ratio: devicePixelRatio })

/** Where the header's logo rests, even while the header itself is still coming in. */
function aim(logo: Element | null): Place | null {
  const r = logo?.getBoundingClientRect()
  if (!r?.height) return null
  const bar = logo!.closest('header')?.getBoundingClientRect()
  return placeIn({ left: r.left - (bar?.left ?? 0), top: r.top - (bar?.top ?? 0), height: r.height })
}

/** Begins the greeting on the page itself, for browsers where it can't play apart from it. */
function begin(brief: boolean, tell: (news: News) => void) {
  const canvas = document.createElement('canvas')
  canvas.className = 'loader'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.append(canvas)
  return { canvas, hand: play(canvas, { screen: screen(), brief, calm: calm.matches }, tell) }
}

/** Takes over a greeting that already plays. */
function join({ worker, canvas, news }: Begun, tell: (news: News) => void) {
  // Nobody has to wait for a greeting that can't come.
  const skip = () => (['open', 'over'] as const).forEach(tell)
  const patience = setTimeout(() => document.hidden || skip(), 8000)
  const say =
    (does: keyof Hand) =>
    (...all: unknown[]) =>
      worker.postMessage({ does, with: all } as Order)
  const hand = { go: say('go'), home: say('home'), rush: say('rush'), resize: say('resize') } as Hand
  const hear = (what: News) => {
    clearTimeout(patience)
    tell(what)
  }
  worker.onmessage = ({ data }: MessageEvent<News>) => hear(data)
  worker.onerror = skip
  news.forEach(hear)
  return { canvas, hand }
}

/**
 * Lets the greeting go once `ready` settles. While the logo is on its way, the
 * page has the class `landing`, which hides the header's own logo.
 */
export function greet(ready: Promise<unknown>, { brief, home, open }: Page) {
  const page = document.documentElement.classList
  const quit = new AbortController()
  let carried = false
  let seen = () => {}
  const whole = new Promise<void>((done) => (seen = done))
  const answers: Record<News, () => void> = {
    whole: () => seen(),
    open: () => open(carried),
    landed() {
      page.remove('landing')
      // Both logos show for a moment, so that there is never none.
      requestAnimationFrame(() => requestAnimationFrame(() => hand.home()))
    },
    over() {
      quit.abort()
      canvas.remove()
      begun?.worker.terminate()
    },
  }
  const tell = (news: News) => queueMicrotask(answers[news])
  const begun = window.greeting?.lost ? undefined : window.greeting
  if (window.greeting?.lost) window.greeting.canvas.remove()
  const { canvas, hand } = begun ? join(begun, tell) : begin(brief, tell)

  for (const kind of ['pointerdown', 'keydown', 'wheel']) {
    addEventListener(kind, () => hand.rush(), { passive: true, signal: quit.signal })
  }
  const resize = () => hand.resize(screen(), aim(home()))
  addEventListener('resize', resize, { signal: quit.signal })
  if (begun && (begun.screen.w !== innerWidth || begun.screen.h !== innerHeight)) resize()
  void Promise.all([whole, ready.catch(() => {})]).then(() => {
    const to = calm.matches ? null : aim(home())
    carried = !!to
    if (to) page.add('landing')
    hand.go(to)
  })
}
