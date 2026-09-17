import { PRODUCT, ZONES, zoneById } from '../../config/product.manifest'
import { countRender } from '../../lib/instrument'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { LightingPanel } from './LightingPanel'
import { PriceSummary } from './PriceSummary'
import { ZoneSection } from './ZoneSection'

/**
 * The configurator body, shared verbatim between the desktop side panel and the
 * mobile bottom sheet. One definition, two shells.
 */
export function PanelContent() {
  countRender('PanelContent')
  const activeZone = useConfiguratorStore((state) => state.ui.activeZone)
  const setActiveZone = useConfiguratorStore((state) => state.setActiveZone)
  const zone = zoneById(activeZone)

  return (
    <div className="space-y-5">
      <header>
        <h2 className="font-display text-[19px] leading-tight font-medium text-ink">{PRODUCT.name}</h2>
        <p className="mt-0.5 font-mono text-[10px] tracking-[0.14em] text-ink-faint uppercase">
          {PRODUCT.tagline}
        </p>
      </header>

      <div>
        <div role="tablist" aria-label="Configuration zone" className="flex flex-wrap gap-1.5">
          {ZONES.map((candidate) => {
            const active = candidate.id === activeZone
            return (
              <button
                key={candidate.id}
                type="button"
                role="tab"
                id={`zone-tab-${candidate.id}`}
                aria-selected={active}
                aria-controls="zone-panel"
                onClick={() => setActiveZone(candidate.id)}
                className={[
                  'cursor-pointer rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors',
                  active
                    ? 'border-accent bg-accent text-on-accent'
                    : 'border-line text-ink-muted hover:border-line-strong hover:text-ink',
                ].join(' ')}
              >
                {candidate.label}
              </button>
            )
          })}
        </div>

        <div
          role="tabpanel"
          id="zone-panel"
          aria-labelledby={`zone-tab-${activeZone}`}
          className="pt-4"
        >
          <ZoneSection zone={zone} />
        </div>
      </div>

      <div className="h-px bg-line" aria-hidden="true" />

      <LightingPanel />

      <div className="h-px bg-line" aria-hidden="true" />

      <PriceSummary />
    </div>
  )
}
