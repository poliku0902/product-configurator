import type { ZoneDef } from '../../config/product.manifest'
import { ColorSwatchGrid } from './ColorSwatchGrid'
import { FinishPicker } from './FinishPicker'
import { SectionLabel } from './primitives'

/**
 * One configurable zone. Generated from the manifest — adding a sixth zone
 * means adding an entry to `ZONES`, not writing a component.
 */
export function ZoneSection({ zone }: { zone: ZoneDef }) {
  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[15px] leading-none font-semibold tracking-[-0.015em] text-ink">
          {zone.label}
        </h2>
        <span className="text-[11.5px] text-ink-faint">{zone.note}</span>
      </div>

      <ColorSwatchGrid zone={zone} />

      {zone.kind === 'color+finish' ? (
        <div className="space-y-2.5 pt-0.5">
          <SectionLabel>Surface finish</SectionLabel>
          <FinishPicker zone={zone} />
        </div>
      ) : null}
    </div>
  )
}
