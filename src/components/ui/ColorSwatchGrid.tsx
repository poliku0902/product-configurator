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
        className="grid grid-cols-5 justify-items-center gap-x-2 gap-y-2.5"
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
                'grid h-[38px] w-[38px] cursor-pointer place-items-center rounded-full border',
                'transition-all duration-150 ease-out active:scale-[0.95]',
                active
                  ? 'border-transparent ring-2 ring-ink ring-offset-2 ring-offset-surface'
                  : 'border-ink/15 hover:scale-[1.08]',
              ].join(' ')}
              style={{ backgroundColor: swatch.hex }}
            >
              {active ? (
                <IconCheck className="h-3.5 w-3.5" style={{ color: contrastOn(swatch.hex) }} />
              ) : null}
            </button>
          )
        })}
      </div>

      <div className="mt-3.5 flex items-center justify-between gap-3 rounded-xl border border-line/80 bg-surface-2/55 px-3 py-2">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-[12px] font-medium text-ink">
            {named ? named.label : 'Custom'}
          </span>
          <span className="font-mono text-[10.5px] text-ink-faint tabular-nums">
            {color.toUpperCase()}
          </span>
        </div>

        <label className="relative flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-1 text-[11px] font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
          <span className="sr-only">Custom colour for {zone.label}</span>
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 rounded-full"
            style={{
              backgroundColor: color,
              boxShadow: 'inset 0 0 0 1px rgba(128,128,128,0.32)',
            }}
          />
          <span aria-hidden="true">Pick</span>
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
