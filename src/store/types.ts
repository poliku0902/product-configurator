import type { FinishId } from '../config/finishes'
import type { ViewId } from '../config/views'
import { ZONES, type ZoneId } from '../config/product.manifest'

export type EnvPreset = 'studio' | 'softbox' | 'sunset' | 'rim'

export interface ZoneSelection {
  color: string
  finish: FinishId
}

export interface LightingState {
  preset: EnvPreset
  /** Overall environment intensity, 0–2.5. */
  intensity: number
  /** Key light rotation around Y, degrees. */
  azimuth: number
  /** Key light height above the horizon, degrees. */
  elevation: number
  accent: string
  accentStrength: number
}

/**
 * The serialisable half of the app. This is the only thing that goes into the
 * URL, into localStorage, and onto the undo stack — and notably it contains no
 * THREE objects. Materials live in a plain Map outside React.
 */
export interface ConfigSnapshot {
  zones: Record<ZoneId, ZoneSelection>
  view: ViewId
  lighting: LightingState
}

export const DEFAULT_LIGHTING: LightingState = {
  preset: 'studio',
  intensity: 1.15,
  azimuth: 42,
  elevation: 34,
  accent: '#ff7a00',
  accentStrength: 0.55,
}

export function defaultConfig(): ConfigSnapshot {
  const zones = {} as Record<ZoneId, ZoneSelection>
  for (const zone of ZONES) {
    zones[zone.id] = { color: zone.defaultColor, finish: zone.defaultFinish }
  }
  return { zones, view: 'hero', lighting: { ...DEFAULT_LIGHTING } }
}

/**
 * Bounds for the lighting controls.
 *
 * These are shared by the sliders, the dial and the URL parser on purpose: a
 * hand-edited share link has to clamp to exactly the range the UI can
 * represent, and two copies of these numbers would eventually disagree.
 */
export const LIGHTING_LIMITS = {
  intensity: { min: 0, max: 2.5, step: 0.05 },
  azimuth: { min: 0, max: 360, step: 1 },
  elevation: { min: 5, max: 85, step: 1 },
  accentStrength: { min: 0, max: 2, step: 0.05 },
} as const

export const ENV_PRESETS: readonly { id: EnvPreset; label: string; hint: string }[] = [
  { id: 'studio', label: 'Studio', hint: 'Neutral three-point' },
  { id: 'softbox', label: 'Softbox', hint: 'Broad and even' },
  { id: 'sunset', label: 'Sunset', hint: 'Warm low key' },
  { id: 'rim', label: 'Rim', hint: 'Hard backlight' },
]
