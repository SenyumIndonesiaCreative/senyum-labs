/** Another choice of work on the wall: what stays glides to its new place, what leaves fades where it hung. */
import { flushSync } from 'react-dom'
import { calm, windowHigh } from '~/garis/stage'
import { carry, land, layerOf, spotOf, type Spot } from './carry'
import { EASE } from './motion'

const inSight = ({ top, height }: Spot) => top + height > -80 && top < windowHigh() + 80
const tilesOn = (wall: HTMLElement) => [...wall.querySelectorAll<HTMLElement>('.tile:not(.going)')]

export function rehang(wall: HTMLElement | null, change: () => void) {
  if (!wall || calm.matches) return flushSync(change)
  wall.querySelectorAll('.going').forEach((el) => el.remove())
  // Read before anything moves, also when the last choice is still on its way.
  const before = tilesOn(wall).map((tile) => ({ tile, id: tile.dataset.post!, spot: spotOf(tile) }))
  before.forEach(({ tile }) => land(tile))
  flushSync(change)

  const old = new Map(before.map((it) => [it.id, it]))
  const now = tilesOn(wall).map((tile) => ({ tile, id: tile.dataset.post!, spot: spotOf(tile) }))
  const { left, top } = wall.getBoundingClientRect()
  for (const { tile, id, spot } of now) {
    const was = old.get(id)
    old.delete(id)
    if (was) {
      const arrived = was.tile.classList.contains('in')
      if (!arrived || !(inSight(was.spot) || inSight(spot))) continue
      tile.classList.add('in')
      const image = tile.querySelector('img')
      // It was on the wall a moment ago, so it doesn't have to wait until it is seen.
      if (image) image.loading = 'eager'
      const layers = image ? [layerOf(image)] : []
      // Someone chose before the lines had closed into the picture. In a new frame the last drawing fades on the way.
      const drawing = was.tile.querySelector('canvas')
      if (drawing && tile === was.tile) layers.push({ el: drawing, width: spot.width, height: spot.height })
      else if (drawing) {
        tile.append(drawing)
        drawing.style.transition = 'none'
        const over = () => drawing.remove()
        drawing.animate({ opacity: [1, 0] }, { duration: 420, fill: 'forwards' }).finished.then(over, over)
        layers.push(layerOf(drawing))
      }
      void carry(tile, layers, was.spot, spot, 720)
    } else if (tile.classList.contains('done') && inSight(spot)) {
      tile.animate(
        { opacity: [0, 1], scale: [0.94, 1] },
        { duration: 620, delay: 120, easing: EASE, fill: 'backwards' },
      )
    }
  }
  // React has let go of these, so they go back in as mere pictures.
  for (const { tile, spot } of old.values()) {
    if (!inSight(spot)) continue
    tile.classList.add('going')
    tile.removeAttribute('data-post')
    tile.inert = true
    Object.assign(tile.style, {
      left: `${spot.left - left}px`,
      top: `${spot.top - top}px`,
      width: `${spot.width}px`,
      height: `${spot.height}px`,
    })
    wall.append(tile)
    const gone = () => tile.remove()
    tile
      .animate({ opacity: [1, 0], scale: [1, 0.94] }, { duration: 420, easing: EASE, fill: 'forwards' })
      .finished.then(gone, gone)
  }
}
