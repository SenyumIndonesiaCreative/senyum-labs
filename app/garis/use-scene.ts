import { useEffect, useRef, type RefObject } from 'react'
import { show, type Scene } from './stage'

/** Draws on a canvas for as long as the component is on the page. */
export function useScene(canvas: RefObject<HTMLCanvasElement | null>, make: () => Scene, most?: number) {
  const latest = useRef(make)
  latest.current = make
  useEffect(() => {
    if (canvas.current) return show(canvas.current, latest.current(), most)
  }, [canvas, most])
}
