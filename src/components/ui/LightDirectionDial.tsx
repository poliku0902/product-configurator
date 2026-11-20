import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { LIGHTING_LIMITS } from '../../store/types'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { SectionLabel } from './primitives'

const { min: MIN_ELEVATION, max: MAX_ELEVATION } = LIGHTING_LIMITS.elevation

/**
 * Drag-to-aim key light.
 *
 * The dial is a plan view of the hemisphere above the product: angle around the
 * centre is azimuth, distance from the centre is how high the light sits.
 * The range inputs beside it are the dial's keyboard-accessible twin.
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
  const dotX = 50 + Math.sin(radians) * radius * 46
  const dotY = 50 - Math.cos(radians) * radius * 46

  return (
    <div className="space-y-2.5">
      <SectionLabel hint={`${Math.round(azimuth)}° · ${Math.round(elevation)}°`}>
        Key light
      </SectionLabel>

      <div className="flex items-center gap-3.5 rounded-xl border border-line/80 bg-surface-2/45 p-3">
        <div
          ref={dialRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          aria-hidden="true"
          className="relative aspect-square w-[108px] shrink-0 cursor-grab touch-none overflow-hidden rounded-full border border-line-strong/80 bg-surface active:cursor-grabbing"
          style={{
            backgroundImage: `radial-gradient(circle at ${dotX}% ${dotY}%, color-mix(in srgb, ${accent} 20%, transparent), transparent 62%)`,
          }}
        >
          {/* Hemisphere guides — outer rim is low elevation, centre is zenith. */}
          <span className="absolute inset-[18%] rounded-full border border-line/80" />
          <span className="absolute inset-[42%] rounded-full border border-line/60" />
          <span className="absolute top-1/2 left-1/2 h-px w-[86%] -translate-x-1/2 -translate-y-1/2 bg-line/65" />
          <span className="absolute top-1/2 left-1/2 h-[86%] w-px -translate-x-1/2 -translate-y-1/2 bg-line/65" />

          {/* Cardinal reference ticks */}
          <span className="absolute top-1.5 left-1/2 h-1 w-px -translate-x-1/2 bg-line-strong" />
          <span className="absolute bottom-1.5 left-1/2 h-1 w-px -translate-x-1/2 bg-line-strong" />
          <span className="absolute top-1/2 left-1.5 h-px w-1 -translate-y-1/2 bg-line-strong" />
          <span className="absolute top-1/2 right-1.5 h-px w-1 -translate-y-1/2 bg-line-strong" />

          <span
            className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface transition-[left,top] duration-75"
            style={{
              left: `${dotX}%`,
              top: `${dotY}%`,
              backgroundColor: accent,
              boxShadow: `0 0 12px ${accent}`,
            }}
          />
        </div>

        <div className="min-w-0 flex-1 space-y-2.5">
          <label className="block space-y-1">
            <span className="flex items-baseline justify-between text-[11px]">
              <span className="text-ink-muted">Azimuth</span>
              <span className="font-mono text-[10.5px] text-ink-faint tabular-nums">
                {Math.round(azimuth)}°
              </span>
            </span>
            <input
              type="range"
              min={LIGHTING_LIMITS.azimuth.min}
              max={LIGHTING_LIMITS.azimuth.max}
              step={LIGHTING_LIMITS.azimuth.step}
              value={Math.round(azimuth)}
              aria-label="Key light azimuth in degrees"
              onChange={(event) => setLighting({ azimuth: Number(event.target.value) })}
              className="aura-range"
            />
          </label>

          <label className="block space-y-1">
            <span className="flex items-baseline justify-between text-[11px]">
              <span className="text-ink-muted">Elevation</span>
              <span className="font-mono text-[10.5px] text-ink-faint tabular-nums">
                {Math.round(elevation)}°
              </span>
            </span>
            <input
              type="range"
              min={MIN_ELEVATION}
              max={MAX_ELEVATION}
              step={LIGHTING_LIMITS.elevation.step}
              value={Math.round(elevation)}
              aria-label="Key light elevation in degrees"
              onChange={(event) => setLighting({ elevation: Number(event.target.value) })}
              className="aura-range"
            />
          </label>
        </div>
      </div>
    </div>
  )
}
