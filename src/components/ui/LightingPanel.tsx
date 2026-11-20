import { ENV_PRESETS, LIGHTING_LIMITS } from '../../store/types'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { IconCheck } from './icons'
import { LightDirectionDial } from './LightDirectionDial'
import { SectionLabel } from './primitives'

export function LightingPanel() {
  const preset = useConfiguratorStore((state) => state.lighting.preset)
  const intensity = useConfiguratorStore((state) => state.lighting.intensity)
  const accent = useConfiguratorStore((state) => state.lighting.accent)
  const accentStrength = useConfiguratorStore((state) => state.lighting.accentStrength)
  const setLighting = useConfiguratorStore((state) => state.setLighting)

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <SectionLabel>Environment rig</SectionLabel>
        <div role="radiogroup" aria-label="Lighting environment" className="grid grid-cols-2 gap-2">
          {ENV_PRESETS.map((option) => {
            const active = preset === option.id
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setLighting({ preset: option.id })}
                className={[
                  'cursor-pointer rounded-xl border px-3 py-2.5 text-left transition-all duration-150',
                  active
                    ? 'border-ink bg-surface-2/95 text-ink'
                    : 'border-line bg-transparent text-ink-muted hover:border-line-strong hover:bg-surface-2/45 hover:text-ink',
                ].join(' ')}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-ink">{option.label}</span>
                  {active ? <IconCheck className="h-3 w-3 shrink-0 text-accent" /> : null}
                </span>
                <span className="mt-0.5 block truncate text-[10.5px] leading-tight text-ink-faint">
                  {option.hint}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <label className="block space-y-1.5">
        <SectionLabel hint={`${intensity.toFixed(2)}×`}>Exposure intensity</SectionLabel>
        <input
          type="range"
          min={LIGHTING_LIMITS.intensity.min}
          max={LIGHTING_LIMITS.intensity.max}
          step={LIGHTING_LIMITS.intensity.step}
          value={intensity}
          onChange={(event) => setLighting({ intensity: Number(event.target.value) })}
          className="aura-range"
        />
      </label>

      <LightDirectionDial />

      <div className="space-y-2">
        <SectionLabel hint={`${Math.round(accentStrength * 100)}%`}>Accent rim</SectionLabel>
        <div className="flex items-center gap-3 rounded-xl border border-line/80 bg-surface-2/45 px-3 py-2">
          <label className="relative grid h-7 w-7 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-full border border-line-strong/80 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
            <span className="sr-only">Accent rim colour</span>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ backgroundColor: accent }}
            />
            <input
              type="color"
              value={accent}
              onChange={(event) => setLighting({ accent: event.target.value })}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
          <input
            type="range"
            min={LIGHTING_LIMITS.accentStrength.min}
            max={LIGHTING_LIMITS.accentStrength.max}
            step={LIGHTING_LIMITS.accentStrength.step}
            value={accentStrength}
            aria-label="Accent rim strength"
            onChange={(event) => setLighting({ accentStrength: Number(event.target.value) })}
            className="aura-range min-w-0 flex-1"
          />
        </div>
      </div>
    </div>
  )
}
