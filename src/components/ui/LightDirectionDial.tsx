import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { LIGHTING_LIMITS } from '../../store/types'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { SectionLabel } from './primitives'

const { min: MIN_ELEVATION, max: MAX_ELEVATION } = LIGHTING_LIMITS.elevation

/**
 * Drag-to-aim key light.
 *
 * The dial is a plan view of the hemisphere above the product: angle around the
 * centre is azimuth, distance from the centre is how high the light sits. Two
 * abstract sliders would be easier to build and much harder to *use* — this is
 * the most screenshot-able control in the app.
 *
 * The range inputs below are not a fallback for the dial so much as the dial's
 * keyboard-accessible twin. A pointer-only control would fail a11y outright.
 */
export function LightDirectionDial() {
  const azimuth = useConfiguratorStore((state) => state.lighting.azimuth)
  const elevation = useConfiguratorStore((state) => state.lighting.elevation)
  const accent = useConfiguratorStore((state) => state.lighting.accent)
  const setLighting = useConfiguratorStore((state) => state.setLighting)

  const dialRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  const applyFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = dialRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const halfW = rect.width / 2
      const halfH = rect.height / 2
      const dx = (clientX - (rect.left + halfW)) / halfW
      const dy = (clientY - (rect.top + halfH)) / halfH

      const radius = Math.min(1, Math.hypot(dx, dy))
      let nextAzimuth = (Math.atan2(dx, -dy) * 180) / Math.PI
      if (nextAzimuth < 0) nextAzimuth += 360

      setLighting({
        azimuth: Math.round(nextAzimuth),
        elevation: Math.round(MAX_ELEVATION - radius * (MAX_ELEVATION - MIN_ELEVATION)),
      })
    },
    [setLighting],
  )

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragging.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
    applyFromPointer(event.clientX, event.clientY)
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return
    applyFromPointer(event.clientX, event.clientY)
  }

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragging.current = false
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const radius = (MAX_ELEVATION - elevation) / (MAX_ELEVATION - MIN_ELEVATION)
  const radians = (azimuth * Math.PI) / 180
  const dotX = 50 + Math.sin(radians) * radius * 50
  const dotY = 50 - Math.cos(radians) * radius * 50

  return (
    <div className="space-y-2">
      <SectionLabel hint={`${Math.round(azimuth)}° · ${Math.round(elevation)}°`}>Key light</SectionLabel>

      <div className="flex items-center gap-3">
        <div
          ref={dialRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="relative aspect-square w-[104px] shrink-0 cursor-grab touch-none rounded-full border border-line bg-surface-2 active:cursor-grabbing"
        >
          {/* Hemisphere guides — the outermost ring is the horizon. */}
          <span className="absolute inset-[16%] rounded-full border border-line/70" aria-hidden="true" />
          <span className="absolute inset-[42%] rounded-full border border-line/50" aria-hidden="true" />
          <span
            className="absolute top-1/2 left-1/2 h-px w-[84%] -translate-x-1/2 -translate-y-1/2 bg-line/60"
            aria-hidden="true"
          />
          <span
            className="absolute top-1/2 left-1/2 h-[84%] w-px -translate-x-1/2 -translate-y-1/2 bg-line/60"
            aria-hidden="true"
          />
          <span
            aria-hidden="true"
            className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface transition-[left,top] duration-75"
            style={{
              left: `${dotX}%`,
              top: `${dotY}%`,
              backgroundColor: accent,
              boxShadow: `0 0 12px ${accent}`,
            }}
          />
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <label className="block">
            <span className="sr-only">Key light azimuth in degrees</span>
            <input
              type="range"
              min={LIGHTING_LIMITS.azimuth.min}
              max={LIGHTING_LIMITS.azimuth.max}
              step={LIGHTING_LIMITS.azimuth.step}
              value={Math.round(azimuth)}
              onChange={(event) => setLighting({ azimuth: Number(event.target.value) })}
              className="w-full accent-[var(--color-accent)]"
            />
          </label>
          <label className="block">
            <span className="sr-only">Key light elevation in degrees</span>
            <input
              type="range"
              min={MIN_ELEVATION}
              max={MAX_ELEVATION}
              step={LIGHTING_LIMITS.elevation.step}
              value={Math.round(elevation)}
              onChange={(event) => setLighting({ elevation: Number(event.target.value) })}
              className="w-full accent-[var(--color-accent)]"
            />
          </label>
          <p className="text-[10.5px] leading-tight text-ink-faint">
            Drag to aim the key light. Rings mark 60° and 30° elevation.
          </p>
        </div>
      </div>
    </div>
  )
}
