import * as THREE from 'three'
import { FINISHES } from '../config/finishes'
import type { ZoneId } from '../config/product.manifest'
import type { ZoneSelection } from '../store/types'
import { getMaterial } from './materialRegistry'
import { getProceduralMap } from './proceduralTextures'

const WHITE = new THREE.Color('#ffffff')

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
  material.sheenColor.copy(material.color).lerp(WHITE, 0.38)
  material.roughness = finish.roughness
  material.metalness = finish.metalness
  material.envMapIntensity = finish.envMapIntensity

  const nextClearcoat = finish.clearcoat ?? 0
  const nextClearcoatRoughness = finish.clearcoatRoughness ?? 0
  const nextSheen = finish.sheen ?? 0
  const nextSheenRoughness = finish.sheenRoughness ?? 0.5
  const nextAnisotropy = finish.anisotropy ?? 0
  const nextAnisotropyRotation = finish.anisotropyRotation ?? 0

  // Toggling physical shader features between 0 and >0 changes shader #defines
  // (USE_CLEARCOAT, USE_SHEEN, USE_ANISOTROPY). Colour-only edits never touch
  // finish properties, so `material.version` stays flat during colour edits.
  if (
    (material.clearcoat > 0) !== (nextClearcoat > 0) ||
    (material.sheen > 0) !== (nextSheen > 0) ||
    (material.anisotropy > 0) !== (nextAnisotropy > 0)
  ) {
    material.needsUpdate = true
  }

  material.clearcoat = nextClearcoat
  material.clearcoatRoughness = nextClearcoatRoughness
  material.sheen = nextSheen
  material.sheenRoughness = nextSheenRoughness
  material.anisotropy = nextAnisotropy
  material.anisotropyRotation = nextAnisotropyRotation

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
