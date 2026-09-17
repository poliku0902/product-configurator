import { FINISHES } from '../config/finishes'
import type { ZoneId } from '../config/product.manifest'
import type { ZoneSelection } from '../store/types'
import { getMaterial } from './materialRegistry'
import { getProceduralMap } from './proceduralTextures'

/**
 * Push one zone's selection onto its live material.
 *
 * Called from a zustand subscription, never from a React render. The return
 * value is whether a material was actually found — useful in tests, where
 * "the swatch changed state" and "the GPU object changed" are different claims.
 */
export function applyZone(zone: ZoneId, selection: ZoneSelection): boolean {
  const material = getMaterial(zone)
  if (!material) return false

  const finish = FINISHES[selection.finish]

  material.color.set(selection.color)
  material.roughness = finish.roughness
  material.metalness = finish.metalness
  material.envMapIntensity = finish.envMapIntensity

  const nextNormal = finish.normalMap ? getProceduralMap(finish.normalMap, finish.repeat) : null
  const nextRoughness = finish.roughnessMap
    ? getProceduralMap(finish.roughnessMap, finish.repeat)
    : null

  // `needsUpdate` forces a shader recompile, so only flag it when the *set* of
  // maps changes — not on every colour tweak.
  if (material.normalMap !== nextNormal) {
    material.normalMap = nextNormal
    material.needsUpdate = true
  }
  const scale = finish.normalScale ?? 1
  material.normalScale.set(scale, scale)

  if (material.roughnessMap !== nextRoughness) {
    material.roughnessMap = nextRoughness
    material.needsUpdate = true
  }

  return true
}
