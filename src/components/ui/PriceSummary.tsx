import { useState } from 'react'
import { PRODUCT, ZONES } from '../../config/product.manifest'
import { finishLabel, finishUpcharge, formatPrice, priceFor } from '../../lib/pricing'
import { useAnimatedNumber } from '../../lib/useAnimatedNumber'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { IconChevron } from './icons'

export function PriceSummary() {
  const zones = useConfiguratorStore((state) => state.zones)
  const [expanded, setExpanded] = useState(false)
  const total = priceFor(zones)
  const animated = useAnimatedNumber(total)

  return (
    <div className="space-y-2.5">
      {expanded ? (
        <div
          id="price-breakdown"
          className="space-y-1.5 rounded-xl border border-line/80 bg-surface-2/50 p-3"
        >
          <div className="flex items-baseline justify-between gap-3 text-[11.5px] text-ink-muted">
            <span>{PRODUCT.name} base</span>
            <span className="font-mono text-[11px] text-ink tabular-nums">
              {formatPrice(PRODUCT.basePrice)}
            </span>
          </div>

          <div className="space-y-1 pt-0.5">
            {ZONES.map((zone) => {
              const selection = zones[zone.id]
              const upcharge = finishUpcharge(selection.finish)
              return (
                <div key={zone.id} className="flex items-center gap-2 text-[11px] text-ink-faint">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full border border-line-strong/60"
                    style={{ backgroundColor: selection.color }}
                  />
                  <span className="truncate text-ink-muted">{zone.label}</span>
                  <span className="truncate text-[10px] text-ink-faint">
                    {finishLabel(selection.finish)}
                  </span>
                  <span className="h-px flex-1 bg-line/70" aria-hidden="true" />
                  <span className="font-mono text-[10.5px] tabular-nums">
                    {upcharge > 0 ? `+${formatPrice(upcharge)}` : 'Included'}
                  </span>
                </div>
              )
            })}
          </div>

          <p className="border-t border-line pt-2 text-[10px] leading-snug text-ink-faint">
            Indicative pricing for a concept studio study. Nothing here is for sale.
          </p>
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="price-breakdown"
          onClick={() => setExpanded((current) => !current)}
          className="group flex cursor-pointer items-center gap-1.5 text-[12px] text-ink-muted transition-colors hover:text-ink"
        >
          <span>Configured total</span>
          <IconChevron
            className={[
              'h-3.5 w-3.5 text-ink-faint transition-transform duration-150 group-hover:text-ink',
              expanded ? 'rotate-180' : '',
            ].join(' ')}
          />
        </button>

        <span
          className="font-mono text-[17px] leading-none font-medium tracking-[-0.02em] text-ink tabular-nums"
          aria-live="polite"
        >
          {formatPrice(Math.round(animated))}
        </span>
      </div>
    </div>
  )
}
