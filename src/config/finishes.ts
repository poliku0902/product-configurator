import type { ZoneId } from './product.manifest'

export type FinishId = 'matte' | 'leather' | 'brushed' | 'fabric'

/** Procedural maps are generated on the fly — there are no texture files to ship. */
export type ProceduralMapId = 'leatherNormal' | 'brushedRoughness' | 'fabricNormal'

export interface FinishDef {
  id: FinishId
  label: string
  hint: string
  roughness: number
  metalness: number
  /** Roughness maps multiply the scalar, so base values are tuned for the map's average. */
  roughnessMap?: ProceduralMapId
  normalMap?: ProceduralMapId
  normalScale?: number
  /** UV repeats across the model's 0–1 UV space. */
  repeat: number
  envMapIntensity: number
}

export const FINISHES: Record<FinishId, FinishDef> = {
  matte: {
    id: 'matte',
    label: 'Matte',
    hint: 'Soft, non-reflective',
    roughness: 0.82,
    metalness: 0,
    repeat: 1,
    envMapIntensity: 0.75,
  },
  leather: {
    id: 'leather',
    label: 'Leather',
    hint: 'Grained, low sheen',
    roughness: 0.74,
    metalness: 0,
    normalMap: 'leatherNormal',
    normalScale: 0.5,
    repeat: 7,
    envMapIntensity: 0.85,
  },
  brushed: {
    id: 'brushed',
    label: 'Brushed metal',
    hint: 'Anisotropic streaks',
    roughness: 0.44,
    metalness: 1,
    roughnessMap: 'brushedRoughness',
    repeat: 4,
    envMapIntensity: 1.4,
  },
  fabric: {
    id: 'fabric',
    label: 'Fabric',
    hint: 'Woven, soft sheen',
    roughness: 0.92,
    metalness: 0,
    normalMap: 'fabricNormal',
    normalScale: 0.65,
    repeat: 16,
    envMapIntensity: 0.6,
  },
}

export const FINISH_IDS: readonly FinishId[] = ['matte', 'leather', 'brushed', 'fabric']

export const FINISH_LIST: readonly FinishDef[] = FINISH_IDS.map((id) => FINISHES[id])

/**
 * Zone-specific overrides. Typed as a *Partial* record on purpose: a plain
 * `Record<string, ...>` tells TypeScript the lookup can never be undefined, which
 * makes any `?? fallback` look like dead code and hides the runtime case where
 * it very much is undefined.
 */
export const FINISHES_FOR_ZONE: Partial<Record<ZoneId, readonly FinishId[]>> = {
  hardware: ['brushed', 'matte'],
}
