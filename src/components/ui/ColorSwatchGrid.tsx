import { PALETTE, swatchFor } from '../../config/palette'
import type { ZoneDef } from '../../config/product.manifest'
import { contrastOn } from '../../lib/color'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { IconCheck } from './icons'

/**
 * Colour swatches.
 *
 * A radiogroup rather than a row of divs: this is a single-choice control, and
 * screen readers should say so. Every swatch carries a name — colour alone is
 * never the only signal, and the check mark's foreground flips with the
 * swatch's luminance so it stays visible on both Ivory and Midnight.
 */
export function ColorSwatchGrid({ zone }: { zone: ZoneDef }) {
  const color = useConfiguratorStore((state) => state.zones[zone.id].color)
  const setZoneColor = useConfiguratorStore((state) => state.setZoneColor)
  const named = swatchFor(color)

  return (
    <div>
      <div
        role="radiogroup"
        aria-label={`${zone.label} colour`}
        className="grid grid-cols-5 gap-2"
      >
        {PALETTE.map((swatch) => {
          const active = color.toLowerCase() === swatch.hex.toLowerCase()
          return (
            <button
              key={swatch.id}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={swatch.label}
              title={swatch.label}
              onClick={() => setZoneColor(zone.id, swatch.hex)}
              className={[
                'grid aspect-square cursor-pointer place-items-center rounded-full border',
                'transition-transform duration-150',
                active
                  ? 'border-transparent ring-2 ring-accent ring-offset-2 ring-offset-surface'
                  : 'border-line-strong/50 hover:scale-[1.09]',
              ].join(' ')}
              style={{ backgroundColor: swatch.hex }}
            >
              {active ? (
                <IconCheck className="h-4 w-4" style={{ color: contrastOn(swatch.hex) }} />
              ) : null}
            </button>
          )
        })}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-[12px] text-ink-muted">
          {named ? named.label : 'Custom'}
          <span className="mx-1.5 text-ink-faint">·</span>
          <span className="font-mono text-[11px] text-ink-faint">{color.toUpperCase()}</span>
        </span>
        <label className="relative grid h-7 w-9 cursor-pointer place-items-center overflow-hidden rounded-md border border-line">
          <span className="sr-only">Custom colour for {zone.label}</span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ backgroundColor: color }}
          />
          <input
            type="color"
            value={color}
            onChange={(event) => setZoneColor(zone.id, event.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  )
}
