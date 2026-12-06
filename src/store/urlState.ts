import { FINISHES, FINISHES_FOR_ZONE, FINISH_IDS, type FinishId } from '../config/finishes'
import { VIEW_BY_ID, type ViewId } from '../config/views'
import { ZONES } from '../config/product.manifest'
import {
  LIGHTING_LIMITS,
  defaultConfig,
  type ConfigSnapshot,
  type EnvPreset,
} from './types'

const STORAGE_KEY = 'aura-one:config:v1'

const FINISH_CODES: Record<FinishId, string> = {
  matte: 'm',
  leather: 'l',
  brushed: 'b',
  fabric: 'f',
}
const CODE_TO_FINISH = Object.fromEntries(
  Object.entries(FINISH_CODES).map(([k, v]) => [v, k as FinishId]),
) as Partial<Record<string, FinishId>>

const ENV_PRESETS: EnvPreset[] = ['studio', 'softbox', 'sunset', 'rim']

const hex = (value: string) => value.replace('#', '').toLowerCase()
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/**
 * Compact, readable share links:
 *   ?z=8b5a2b-2e3135-1b2430-8e9297-ff7a00&f=l-f-l-b-m&v=hero&l=studio,1.15,42,34,ff7a00,0.55
 *
 * Parsing is deliberately total: anything unrecognised falls back to the
 * default rather than throwing. A hand-edited URL should degrade, not explode.
 */
export function serializeConfig(config: ConfigSnapshot): string {
  const params = new URLSearchParams()
  params.set('z', ZONES.map((z) => hex(config.zones[z.id].color)).join('-'))
  params.set('f', ZONES.map((z) => FINISH_CODES[config.zones[z.id].finish]).join('-'))
  params.set('v', config.view)
  const l = config.lighting
  params.set(
    'l',
    [l.preset, l.intensity, l.azimuth, l.elevation, hex(l.accent), l.accentStrength].join(','),
  )
  return params.toString()
}

export function parseConfig(search: string): { config: ConfigSnapshot; matched: boolean } {
  const config = defaultConfig()
  const params = new URLSearchParams(search)
  let matched = false

  const colors = params.get('z')?.split('-')
  const finishes = params.get('f')?.split('-')

  ZONES.forEach((zone, i) => {
    const raw = colors?.[i]
    if (raw && /^[0-9a-f]{6}$/i.test(raw)) {
      config.zones[zone.id].color = `#${raw.toLowerCase()}`
      matched = true
    }
    if (zone.kind === 'color+finish') {
      const code = finishes?.[i]
      const finish = code ? CODE_TO_FINISH[code] : undefined
      const allowed = FINISHES_FOR_ZONE[zone.id] ?? FINISH_IDS
      if (finish && FINISHES[finish] && allowed.includes(finish)) {
        config.zones[zone.id].finish = finish
        matched = true
      }
    }
  })

  const view = params.get('v')
  if (view && VIEW_BY_ID.has(view as ViewId)) {
    config.view = view as ViewId
    matched = true
  }

  const l = params.get('l')?.split(',')
  if (l && l.length >= 6) {
    const [presetRaw, intensityRaw, azimuthRaw, elevationRaw, accentRaw, accentStrengthRaw] = l
    if (ENV_PRESETS.includes(presetRaw as EnvPreset)) config.lighting.preset = presetRaw as EnvPreset

    const intensity = Number(intensityRaw)
    const azimuth = Number(azimuthRaw)
    const elevation = Number(elevationRaw)
    if (Number.isFinite(intensity)) {
      config.lighting.intensity = clamp(
        intensity,
        LIGHTING_LIMITS.intensity.min,
        LIGHTING_LIMITS.intensity.max,
      )
    }
    if (Number.isFinite(azimuth)) {
      config.lighting.azimuth = clamp(
        azimuth,
        LIGHTING_LIMITS.azimuth.min,
        LIGHTING_LIMITS.azimuth.max,
      )
    }
    if (Number.isFinite(elevation)) {
      config.lighting.elevation = clamp(
        elevation,
        LIGHTING_LIMITS.elevation.min,
        LIGHTING_LIMITS.elevation.max,
      )
    }

    if (accentRaw && /^[0-9a-f]{6}$/i.test(accentRaw)) {
      config.lighting.accent = `#${accentRaw.toLowerCase()}`
    }

    const accentStrength = Number(accentStrengthRaw)
    if (Number.isFinite(accentStrength)) {
      config.lighting.accentStrength = clamp(
        accentStrength,
        LIGHTING_LIMITS.accentStrength.min,
        LIGHTING_LIMITS.accentStrength.max,
      )
    }
    matched = true
  }

  return { config, matched }
}

export function readStoredConfig(): ConfigSnapshot | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return parseConfig(raw).config
  } catch {
    return null
  }
}

export function writeStoredConfig(config: ConfigSnapshot): void {
  try {
    localStorage.setItem(STORAGE_KEY, serializeConfig(config))
  } catch {
    /* private mode, quota — not worth surfacing */
  }
}
