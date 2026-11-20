import { useId, useState } from 'react'
import { ZONES, zoneById, type ZoneId } from '../../config/product.manifest'
import { countRender } from '../../lib/instrument'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { LightingPanel } from './LightingPanel'
import { ZoneSection } from './ZoneSection'

type PanelTab = 'materials' | 'lighting'

/**
 * Subscribed per zone so a colour change only updates the single 8px dot
 * without re-rendering the enclosing tab bar.
 */
function ZoneColorDot({ zoneId }: { zoneId: ZoneId }) {
  const color = useConfiguratorStore((state) => state.zones[zoneId].color)
  return (
    <span
      aria-hidden="true"
      className="h-2 w-2 shrink-0 rounded-full ring-1 ring-ink/25"
      style={{ backgroundColor: color }}
    />
  )
}

/**
 * The configurator body, shared verbatim between the desktop side panel and the
 * mobile bottom sheet. One definition, two shells.
 */
export function PanelContent() {
  countRender('PanelContent')
  const uid = useId()
  const [tab, setTab] = useState<PanelTab>('materials')
  const activeZone = useConfiguratorStore((state) => state.ui.activeZone)
  const setActiveZone = useConfiguratorStore((state) => state.setActiveZone)
  const zone = zoneById(activeZone)

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Configurator sections"
        className="grid grid-cols-2 gap-1 rounded-full border border-line/80 bg-surface-2/80 p-1"
      >
        {(
          [
            { id: 'materials', label: 'Materials' },
            { id: 'lighting', label: 'Lighting' },
          ] as const
        ).map((item) => {
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`${uid}-section-tab-${item.id}`}
              aria-selected={active}
              aria-controls={`${uid}-section-panel-${item.id}`}
              onClick={() => setTab(item.id)}
              className={[
                'cursor-pointer rounded-full py-1.5 text-[12px] font-medium transition-all duration-150',
                active ? 'bg-ink text-bg shadow-xs' : 'text-ink-muted hover:text-ink',
              ].join(' ')}
            >
              {item.label}
            </button>
          )
        })}
      </div>

      {tab === 'materials' ? (
        <div
          role="tabpanel"
          id={`${uid}-section-panel-materials`}
          aria-labelledby={`${uid}-section-tab-materials`}
          className="space-y-4"
        >
          <div role="tablist" aria-label="Configuration zone" className="flex flex-wrap gap-1.5">
            {ZONES.map((candidate) => {
              const active = candidate.id === activeZone
              return (
                <button
                  key={candidate.id}
                  type="button"
                  role="tab"
                  id={`${uid}-zone-tab-${candidate.id}`}
                  aria-selected={active}
                  aria-controls={`${uid}-zone-panel`}
                  onClick={() => setActiveZone(candidate.id)}
                  className={[
                    'flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11.5px] font-medium transition-all duration-150',
                    active
                      ? 'border-ink bg-ink text-bg'
                      : 'border-line bg-transparent text-ink-muted hover:border-line-strong hover:bg-surface-2/60 hover:text-ink',
                  ].join(' ')}
                >
                  <ZoneColorDot zoneId={candidate.id} />
                  <span>{candidate.label}</span>
                </button>
              )
            })}
          </div>

          <div
            role="tabpanel"
            id={`${uid}-zone-panel`}
            aria-labelledby={`${uid}-zone-tab-${activeZone}`}
            className="border-t border-line pt-4"
          >
            <ZoneSection zone={zone} />
          </div>
        </div>
      ) : (
        <div
          role="tabpanel"
          id={`${uid}-section-panel-lighting`}
          aria-labelledby={`${uid}-section-tab-lighting`}
        >
          <LightingPanel />
        </div>
      )}
    </div>
  )
}
