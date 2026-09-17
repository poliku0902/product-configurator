import { FINISHES, FINISHES_FOR_ZONE, FINISH_IDS, type FinishId } from '../../config/finishes'
import type { ZoneDef } from '../../config/product.manifest'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { IconCheck } from './icons'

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
              'cursor-pointer rounded-lg border px-2.5 py-2 text-left transition-colors',
              active
                ? 'border-accent bg-accent-soft/60 text-ink'
                : 'border-line text-ink-muted hover:border-line-strong hover:text-ink',
            ].join(' ')}
          >
            <span className="flex items-center gap-1.5">
              <span className="text-[12px] font-medium">{definition.label}</span>
              {active ? <IconCheck className="h-3 w-3 text-accent" /> : null}
            </span>
            <span className="mt-0.5 block text-[10.5px] leading-tight text-ink-faint">
              {definition.hint}
            </span>
          </button>
        )
      })}
    </div>
  )
}
