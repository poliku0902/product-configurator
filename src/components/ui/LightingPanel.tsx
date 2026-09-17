import { ENV_PRESETS, LIGHTING_LIMITS } from '../../store/types'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { LightDirectionDial } from './LightDirectionDial'
import { Chip, SectionLabel } from './primitives'

export function LightingPanel() {
  const preset = useConfiguratorStore((state) => state.lighting.preset)
  const intensity = useConfiguratorStore((state) => state.lighting.intensity)
  const accent = useConfiguratorStore((state) => state.lighting.accent)
  const accentStrength = useConfiguratorStore((state) => state.lighting.accentStrength)
  const setLighting = useConfiguratorStore((state) => state.setLighting)

  return (
    <div className="space-y-3">
      <SectionLabel>Environment</SectionLabel>
      <div role="radiogroup" aria-label="Lighting environment" className="flex flex-wrap gap-1.5">
        {ENV_PRESETS.map((option) => (
          <Chip
            key={option.id}
            role="radio"
            aria-checked={preset === option.id}
            active={preset === option.id}
            title={option.hint}
            onClick={() => setLighting({ preset: option.id })}
          >
            {option.label}
          </Chip>
        ))}
      </div>

      <label className="block space-y-1.5">
        <SectionLabel hint={`${intensity.toFixed(2)}×`}>Environment intensity</SectionLabel>
        <input
          type="range"
          min={LIGHTING_LIMITS.intensity.min}
          max={LIGHTING_LIMITS.intensity.max}
          step={LIGHTING_LIMITS.intensity.step}
          value={intensity}
          onChange={(event) => setLighting({ intensity: Number(event.target.value) })}
          className="w-full accent-[var(--color-accent)]"
        />
      </label>

      <div className="pt-1">
        <LightDirectionDial />
      </div>

      <div className="space-y-2 pt-1">
        <SectionLabel hint={`${Math.round(accentStrength * 100)}%`}>Accent rim</SectionLabel>
        <div className="flex items-center gap-3">
          <label className="relative grid h-8 w-10 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-md border border-line">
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
            className="min-w-0 flex-1 accent-[var(--color-accent)]"
          />
        </div>
      </div>
    </div>
  )
}
