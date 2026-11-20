import { useEffect, useState } from 'react'
import { PRODUCT } from '../../config/product.manifest'
import { useLoading } from '../../store/useLoading'
import { IconAuraMark } from './icons'

const PHASE_LABEL = {
  engine: 'Initialising studio',
  asset: 'Loading model',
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
  const [unmounted, setUnmounted] = useState(false)

  useEffect(() => {
    if (phase !== 'ready') {
      setHidden(false)
      setUnmounted(false)
      return
    }
    const fadeTimer = window.setTimeout(() => setHidden(true), 360)
    const unmountTimer = window.setTimeout(() => setUnmounted(true), 920)
    return () => {
      window.clearTimeout(fadeTimer)
      window.clearTimeout(unmountTimer)
    }
  }, [phase])

  if (unmounted) return null

  const indeterminate = phase === 'engine'
  const percent = Math.round(progress)

  return (
    <div
      role="status"
      aria-live="polite"
      aria-hidden={hidden}
      className={[
        'absolute inset-0 z-40 grid place-items-center bg-bg transition-opacity duration-500 ease-out',
        hidden ? 'pointer-events-none opacity-0' : 'opacity-100',
      ].join(' ')}
    >
      <div className="flex w-[220px] flex-col items-center text-center">
        <span className="mb-4 grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-ink">
          <IconAuraMark className="h-5 w-5" />
        </span>

        <p className="font-display text-[18px] leading-none font-semibold tracking-[-0.02em] text-ink">
          {PRODUCT.name}
        </p>
        <p className="mt-1.5 font-mono text-[9.5px] tracking-[0.18em] text-ink-faint uppercase">
          {PRODUCT.tagline}
        </p>

        <div className="mt-6 h-[2px] w-full overflow-hidden rounded-full bg-line">
          {indeterminate ? (
            <div className="h-full w-1/3 animate-[loading-slide_1.15s_ease-in-out_infinite] rounded-full bg-accent" />
          ) : (
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-200 ease-out"
              style={{ width: `${percent}%` }}
            />
          )}
        </div>

        <p className="mt-3 font-mono text-[10.5px] tracking-[0.04em] text-ink-muted tabular-nums">
          {indeterminate ? PHASE_LABEL[phase] : `${PHASE_LABEL[phase]} · ${percent}%`}
        </p>
      </div>
    </div>
  )
}
