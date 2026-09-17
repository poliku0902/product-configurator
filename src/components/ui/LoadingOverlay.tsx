import { useEffect, useState } from 'react'
import { PRODUCT } from '../../config/product.manifest'
import { useLoading } from '../../store/useLoading'

const PHASE_LABEL = {
  engine: 'Loading renderer',
  asset: 'Loading product',
  ready: 'Ready',
} as const

/**
 * Loading overlay and poster frame.
 *
 * Renders before the graphics chunk has been fetched, which is the whole point:
 * the first thing on screen is intentional rather than a black rectangle, and
 * the heavy 3D bundle never blocks it.
 */
export function LoadingOverlay() {
  const phase = useLoading((state) => state.phase)
  const progress = useLoading((state) => state.progress)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    if (phase !== 'ready') {
      setHidden(false)
      return
    }
    // Let the bar visibly reach 100% before fading.
    const timer = window.setTimeout(() => setHidden(true), 420)
    return () => window.clearTimeout(timer)
  }, [phase])

  // The engine phase has no measurable progress — an indeterminate bar is more
  // honest than a fake percentage that jumps.
  const indeterminate = phase === 'engine'
  const percent = Math.round(progress)

  return (
    <div
      aria-hidden={hidden}
      className={[
        'absolute inset-0 z-40 grid place-items-center bg-bg transition-opacity duration-500',
        hidden ? 'pointer-events-none opacity-0' : 'opacity-100',
      ].join(' ')}
    >
      <div className="w-[228px] text-center">
        <p className="font-display text-[23px] leading-none font-medium text-ink">{PRODUCT.name}</p>
        <p className="mt-2 font-mono text-[10px] tracking-[0.18em] text-ink-faint uppercase">
          {PRODUCT.tagline}
        </p>

        <div className="mt-6 h-[3px] w-full overflow-hidden rounded-full bg-line">
          {indeterminate ? (
            <div className="h-full w-1/3 animate-[loading-slide_1.1s_ease-in-out_infinite] rounded-full bg-accent" />
          ) : (
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-200 ease-out"
              style={{ width: `${percent}%` }}
            />
          )}
        </div>

        <p className="mt-2.5 font-mono text-[11px] text-ink-muted tabular-nums">
          {indeterminate ? PHASE_LABEL[phase] : `${PHASE_LABEL[phase]} · ${percent}%`}
        </p>
      </div>
    </div>
  )
}
