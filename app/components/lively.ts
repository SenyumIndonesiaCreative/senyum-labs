import { mouth, rim } from '~/garis/smile'
import { calm } from '~/garis/stage'
import { EASE } from '~/lib/motion'

/**
 * Brings a drawn Senyum smile to life. Its mouth is a spring: it bends towards
 * wherever `aim` points, from 0 for a straight line to 1 for the full smile.
 */
export function lively(svg: SVGSVGElement, start: number) {
  const lips = svg.querySelector('.mouth')!
  const eyes = [...svg.querySelectorAll('.eye')]
  let goal = start
  let bend = start
  let speed = 0
  let frame = 0
  let last = 0
  const put = () => lips.setAttribute('d', mouth(bend))
  const move = (now: number) => {
    for (let dt = Math.min(0.05, (now - last) / 1000); dt > 0; dt -= 0.004) {
      speed += ((goal - bend) * 190 - speed * 13) * 0.004
      bend += speed * 0.004
    }
    last = now
    if (Math.abs(goal - bend) + Math.abs(speed) < 0.002) {
      bend = goal
      speed = frame = 0
    } else frame = requestAnimationFrame(move)
    put()
  }
  const blink = (delay = 0) => {
    if (calm.matches) return
    const lids = [{ transform: 'scaleY(1)' }, { transform: 'scaleY(.08)' }, { transform: 'scaleY(1)' }]
    eyes.forEach((eye) => eye.animate(lids, { duration: 260, delay, easing: 'ease-in-out' }))
  }
  put()
  return {
    aim(to: number) {
      goal = to
      if (calm.matches) {
        bend = goal
        return put()
      }
      if (frame || (bend === goal && !speed)) return
      last = performance.now()
      frame = requestAnimationFrame(move)
    },
    blink,
    cheer() {
      if (calm.matches) return
      speed = -9 // pulled tight first, then let go
      eyes.forEach((eye, i) =>
        eye.animate(
          [
            { translate: '0 0' },
            { translate: '0 14px', offset: 0.18 },
            { translate: '0 -26px', offset: 0.45 },
            { translate: '0 5px', offset: 0.72 },
            { translate: '0 0' },
          ],
          { duration: 760, delay: i * 55, easing: 'ease-in-out' },
        ),
      )
      blink(820)
      // It sends out a few lines of its own.
      for (let k = 0; k < 3; k++) {
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'path')
        line.setAttribute('d', rim)
        line.setAttribute('class', 'echo')
        svg.prepend(line)
        const spread = line.animate(
          [
            { opacity: 0.8, transform: 'scale(1)' },
            { opacity: 0, transform: `scale(${1.6 + k * 0.4})` },
          ],
          { duration: 1000, delay: 210 + k * 110, easing: EASE, fill: 'both' },
        )
        const gone = () => line.remove()
        spread.finished.then(gone, gone)
      }
    },
    stop: () => cancelAnimationFrame(frame),
  }
}
