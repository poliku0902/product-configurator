import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from './useReducedMotion'

/**
 * Animates a displayed number toward its target.
 *
 * `from` is updated every tick, so a change mid-flight retargets smoothly
 * instead of snapping back to the value the previous animation started from.
 */
export function useAnimatedNumber(value: number, duration = 420): number {
  const reducedMotion = useReducedMotion()
  const [display, setDisplay] = useState(value)
  const fromRef = useRef(value)
  const frameRef = useRef(0)

  useEffect(() => {
    if (reducedMotion) {
      fromRef.current = value
      setDisplay(value)
      return
    }

    const from = fromRef.current
    if (from === value) return

    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - (1 - t) ** 3
      const next = from + (value - from) * eased
      fromRef.current = next
      setDisplay(next)
      if (t < 1) frameRef.current = requestAnimationFrame(tick)
    }

    frameRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameRef.current)
  }, [value, duration, reducedMotion])

  return display
}
