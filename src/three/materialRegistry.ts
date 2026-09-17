import * as THREE from 'three'
import { ZONE_BY_MATERIAL, ZONES, type ZoneId } from '../config/product.manifest'

/**
 * The material registry.
 *
 * This is the boundary the whole architecture is built around: a plain Map of
 * live GPU objects that React never sees. Materials are GPU resources with
 * identity and lifetime — putting one in a store means it gets compared,
 * spread and cloned, all of which are wrong.
 *
 * Lives outside React on purpose. See `StoreBridge` for how state reaches it.
 */
const registry = new Map<ZoneId, THREE.MeshStandardMaterial>()

export function buildRegistry(root: THREE.Object3D): Map<ZoneId, THREE.MeshStandardMaterial> {
  registry.clear()
  const bound = new Set<ZoneId>()

  root.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh) return

    const material = mesh.material
    if (Array.isArray(material)) return // the asset is authored one-material-per-mesh

    const zone = ZONE_BY_MATERIAL.get(material.name)
    if (!zone) return

    // Clone once per zone. `useGLTF` caches the parsed scene graph, so mutating
    // the material in place would leak between zones and persist across
    // remounts — the classic "my colours bleed into each other" bug.
    let cloned = registry.get(zone.id)
    if (!cloned) {
      cloned = (material as THREE.MeshStandardMaterial).clone()
      cloned.name = material.name
      registry.set(zone.id, cloned)
    }

    mesh.material = cloned
    mesh.castShadow = true
    mesh.receiveShadow = true
    bound.add(zone.id)
  })

  // A manifest zone with no matching mesh is silent breakage: the UI renders a
  // swatch that does nothing. Say so loudly instead.
  const missing = ZONES.filter((zone) => !bound.has(zone.id))
  if (missing.length > 0) {
    console.warn(
      `[materialRegistry] manifest zones with no mesh in the model: ${missing
        .map((z) => `${z.id} (expected material "${z.material}")`)
        .join(', ')}`,
    )
  }

  return registry
}

export function getMaterial(zone: ZoneId): THREE.MeshStandardMaterial | undefined {
  return registry.get(zone)
}

export function registrySize(): number {
  return registry.size
}

/**
 * Materials and their maps are ours to dispose — react-three-fiber only
 * auto-disposes objects it created itself, and these are clones.
 */
export function disposeRegistry() {
  for (const material of registry.values()) {
    material.map?.dispose()
    material.normalMap?.dispose()
    material.roughnessMap?.dispose()
    material.metalnessMap?.dispose()
    material.aoMap?.dispose()
    material.dispose()
  }
  registry.clear()
}
