import type { ZoneId } from './product.manifest'

export type FinishId = 'matte' | 'leather' | 'brushed' | 'fabric'

/** Procedural maps are generated on the fly — there are no texture files to ship. */
export type ProceduralMapId =
  | 'matteNormal'
  | 'leatherNormal'
  | 'brushedRoughness'
  | 'brushedNormal'
  | 'fabricNormal'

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
  /** MeshPhysicalMaterial clearcoat layer (0–1) for lacquer / satin / anodized topcoats. */
  clearcoat?: number
  clearcoatRoughness?: number
  /** MeshPhysicalMaterial microfiber/velvet grazing sheen (0–1) for fabric & leather. */
  sheen?: number
  sheenRoughness?: number
  /** MeshPhysicalMaterial directional anisotropic highlight strength (0–1) for brushed metal. */
  anisotropy?: number
  anisotropyRotation?: number
}

export const FINISHES: Record<FinishId, FinishDef> = {
  matte: {
    id: 'matte',
    label: 'Matte',
    hint: 'Soft-touch satin',
    roughness: 0.78,
    metalness: 0,
    normalMap: 'matteNormal',
    normalScale: 0.12,
    repeat: 8,
    envMapIntensity: 0.8,
    clearcoat: 0.12,
    clearcoatRoughness: 0.65,
    sheen: 0.14,
    sheenRoughness: 0.85,
  },
  leather: {
    id: 'leather',
    label: 'Leather',
    hint: 'Full-grain, warm sheen',
    roughness: 0.64,
    metalness: 0,
    normalMap: 'leatherNormal',
    normalScale: 0.58,
    repeat: 7,
    envMapIntensity: 0.95,
    clearcoat: 0.18,
    clearcoatRoughness: 0.48,
    sheen: 0.28,
    sheenRoughness: 0.65,
  },
  brushed: {
    id: 'brushed',
    label: 'Brushed metal',
    hint: 'Anisotropic machined grain',
    roughness: 0.36,
    metalness: 1,
    roughnessMap: 'brushedRoughness',
    normalMap: 'brushedNormal',
    normalScale: 0.24,
    repeat: 4,
    envMapIntensity: 1.55,
    clearcoat: 0.15,
    clearcoatRoughness: 0.28,
    anisotropy: 0.68,
    anisotropyRotation: 0,
  },
  fabric: {
    id: 'fabric',
    label: 'Fabric',
    hint: 'Acoustic weave, velvet rim',
    roughness: 0.88,
    metalness: 0,
    normalMap: 'fabricNormal',
    normalScale: 0.72,
    repeat: 16,
    envMapIntensity: 0.65,
    sheen: 0.82,
    sheenRoughness: 0.76,
  },
}

export const FINISH_IDS: readonly FinishId[] = ['matte', 'leather', 'brushed', 'fabric']

/**
 * Zone-specific overrides. Typed as a *Partial* record on purpose: a plain
 * `Record<string, ...>` tells TypeScript the lookup can never be undefined, which
 * makes any `?? fallback` look like dead code and hides the runtime case where
 * it very much is undefined.
 */
export const FINISHES_FOR_ZONE: Partial<Record<ZoneId, readonly FinishId[]>> = {
  hardware: ['brushed', 'matte'],
}
