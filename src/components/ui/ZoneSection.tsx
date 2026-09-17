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
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-[15px] leading-none font-medium text-ink">{zone.label}</h3>
        <span className="text-[11px] text-ink-faint">{zone.note}</span>
      </div>

      <ColorSwatchGrid zone={zone} />

      {zone.kind === 'color+finish' ? (
        <div className="space-y-2 pt-1">
          <SectionLabel>Finish</SectionLabel>
          <FinishPicker zone={zone} />
        </div>
      ) : null}
    </div>
  )
}
