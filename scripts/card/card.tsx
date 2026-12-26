// One card of 1200 by 630. scripts/cards.ts opens this page, hangs a card in it and takes a picture.
import '@fontsource-variable/funnel-display'
import '@fontsource-variable/funnel-sans'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { Logo } from '~/brand/logo'
import { draw, faceState, flush, prepare, type Drawing } from '~/garis/engine'
import type { Portrait } from '~/lib/media'
import './card.css'

export interface Card {
  name: string
  /** What someone does, or what a post is. */
  line: string
  client?: string
  /** Where the portrait is within the site. A person's card has one, a post's card doesn't. */
  face?: Portrait
  /** The work itself, as a data address. A post without a picture hangs as lines. */
  picture?: string
}

declare global {
  interface Window {
    hang: (card: Card) => Promise<void>
  }
}

const WIDE = 1200
const HIGH = 630
const ROOM = { person: 540, least: 380 }
const root = createRoot(document.body.appendChild(document.createElement('main')))
const find = <T extends HTMLElement>(what: string) => document.querySelector<T>(what)

/** Makes the name as large as fits beside the picture, in at most three lines. */
function fit(name: HTMLElement) {
  for (let size = 92; size >= 40; size -= 2) {
    name.style.fontSize = `${size}px`
    if (name.scrollWidth <= name.clientWidth && name.offsetHeight <= Math.min(290, size * 3.1)) return
  }
}

function View({ name, line, client, face, picture }: Card) {
  const [first, ...rest] = name.split(' ')
  return (
    <>
      <canvas width={WIDE} height={HIGH} />
      <i className="calm above" />
      <i className="calm below" />
      <Logo />
      <div className="words">
        <h1>
          {first}
          {rest.length > 0 && <br />}
          {rest.join(' ')}
        </h1>
        <p>{line}</p>
        {client && <p>{client}</p>}
      </div>
      {picture ? <img className="work" src={picture} alt="" /> : !face && <canvas className="work" width={534} height={534} />}
    </>
  )
}

const paint = (canvas: HTMLCanvasElement, o: Drawing) => {
  draw(canvas.getContext('2d')!, o, 1, 3)
  flush()
}

async function hang(card: Card) {
  const key = `${Date.now()}`
  flushSync(() => root.render(<View key={key} {...card} />))
  const { face } = card
  if (face) {
    const here = { photo: `/${face.photo}`, relief: `/${face.relief}` }
    const start = Date.now()
    while (faceState(here) === 'loading' && Date.now() - start < 15_000) await new Promise((done) => setTimeout(done, 30))
    if (faceState(here) !== 'ready') throw new Error('The portrait is missing.')
    paint(find<HTMLCanvasElement>('canvas')!, { pitch: 5.2, edge: 1, a: { face: here, rect: [830, 330, 640, 640] } })
  } else paint(find<HTMLCanvasElement>('canvas')!, { pitch: 7, a: {} })

  const work = find('.work')
  if (work instanceof HTMLImageElement) await work.decode()
  if (work instanceof HTMLCanvasElement) paint(work, { pitch: 9, paper: [0.95, 0.71, 0.25], faint: [0.08, 0.08, 0.07], a: {} })
  // Words get whatever room the picture leaves.
  const room = work ? Math.max(ROOM.least, work.offsetLeft - 56 - 44) : ROOM.person
  find('.words')!.style.width = `${Math.min(room, ROOM.person)}px`
  fit(find('h1')!)
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
}

prepare(() => {})
await Promise.all([
  document.fonts.load('500 40px "Funnel Display Variable"'),
  document.fonts.load('400 40px "Funnel Sans Variable"'),
])
window.hang = hang
