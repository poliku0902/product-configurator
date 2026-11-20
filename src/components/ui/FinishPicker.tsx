import type { CSSProperties } from 'react'
import { FINISHES, FINISHES_FOR_ZONE, FINISH_IDS, type FinishId } from '../../config/finishes'
import type { ZoneDef } from '../../config/product.manifest'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { IconCheck } from './icons'

const FINISH_PREVIEW: Record<FinishId, CSSProperties> = {
  matte: {
    background: 'linear-gradient(145deg, rgba(160,156,148,0.55), rgba(110,106,99,0.55))',
  },
  leather: {
    background:
      'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.35), transparent 55%), linear-gradient(135deg, rgba(145,104,70,0.8), rgba(74,49,30,0.85))',
  },
  brushed: {
    background:
      'linear-gradient(115deg, rgba(130,134,140,0.9) 0%, rgba(235,238,242,0.95) 45%, rgba(108,112,118,0.9) 60%, rgba(200,204,210,0.9) 100%)',
  },
  fabric: {
    backgroundImage:
      'radial-gradient(rgba(255,255,255,0.32) 0.75px, transparent 0.75px), linear-gradient(135deg, rgba(115,112,106,0.75), rgba(76,74,70,0.85))',
    backgroundSize: '3px 3px, 100% 100%',
  },
}

/**
 * Finish picker.
 *
 * Each option maps to a roughness/metalness pair plus an optional procedural
 * map — so "Leather" isn't a different model, it's the same geometry with a
 * generated normal map and different PBR scalars.
 */
export function FinishPicker({ zone }: { zone: ZoneDef }) {
  const finish = useConfiguratorStore((state) => state.zones[zone.id].finish)
  const setZoneFinish = useConfiguratorStore((state) => state.setZoneFinish)

  // Hardware is metal; offering it "Fabric" would be dishonest.
  const allowed: readonly FinishId[] = FINISHES_FOR_ZONE[zone.id] ?? FINISH_IDS

  return (
    <div role="radiogroup" aria-label={`${zone.label} finish`} className="grid grid-cols-2 gap-2">
      {allowed.map((id) => {
        const definition = FINISHES[id]
        const active = finish === id
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setZoneFinish(zone.id, id)}
            className={[
              'group cursor-pointer rounded-xl border px-3 py-2.5 text-left transition-all duration-150',
              active
                ? 'border-ink bg-surface-2/95 text-ink'
                : 'border-line bg-transparent text-ink-muted hover:border-line-strong hover:bg-surface-2/45 hover:text-ink',
            ].join(' ')}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-3 w-3 shrink-0 rounded-full border border-line-strong/60"
                  style={FINISH_PREVIEW[id]}
                />
                <span className="truncate text-[12px] font-medium text-ink">
                  {definition.label}
                </span>
              </span>
              {active ? <IconCheck className="h-3 w-3 shrink-0 text-accent" /> : null}
            </span>
            <span className="mt-1 block truncate text-[10.5px] leading-tight text-ink-faint">
              {definition.hint}
            </span>
          </button>
        )
      })}
    </div>
  )
}
