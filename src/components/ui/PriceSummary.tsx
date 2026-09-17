import { PRODUCT, ZONES } from '../../config/product.manifest'
import { formatPrice, priceFor } from '../../lib/pricing'
import { useAnimatedNumber } from '../../lib/useAnimatedNumber'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'

export function PriceSummary() {
  const zones = useConfiguratorStore((state) => state.zones)
  const total = priceFor(zones)
  const animated = useAnimatedNumber(total)

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3 text-[12px] text-ink-muted">
        <span>{PRODUCT.name} base</span>
        <span className="font-mono text-[11px]">{formatPrice(PRODUCT.basePrice)}</span>
      </div>

      <div className="space-y-1">
        {ZONES.map((zone) => (
          <div key={zone.id} className="flex items-center gap-2 text-[11px] text-ink-faint">
            <span className="truncate">{zone.label}</span>
            <span className="h-px flex-1 bg-line" aria-hidden="true" />
            <span className="font-mono">{zone.defaultFinish === zones[zone.id].finish ? '—' : 'custom'}</span>
          </div>
        ))}
      </div>

      <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2.5">
        <span className="text-[12px] text-ink-muted">Configured</span>
        <span
          className="font-mono text-[19px] leading-none font-medium text-ink tabular-nums"
          aria-live="polite"
        >
          {formatPrice(Math.round(animated))}
        </span>
      </div>
      <p className="text-[10.5px] leading-tight text-ink-faint">
        Indicative pricing for a demo product. Nothing here is for sale.
      </p>
    </div>
  )
}
