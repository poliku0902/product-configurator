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
const registry = new Map<ZoneId, THREE.MeshPhysicalMaterial>()

export function buildRegistry(root: THREE.Object3D): Map<ZoneId, THREE.MeshPhysicalMaterial> {
  registry.clear()
  const bound = new Set<ZoneId>()

  root.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh) return

    const material = mesh.material
    if (Array.isArray(material)) return // the asset is authored one-material-per-mesh

    const zone = ZONE_BY_MATERIAL.get(material.name)
    if (!zone) return

    // Upgrade once per zone to MeshPhysicalMaterial (clearcoat, velvet sheen,
    // and brushed anisotropy). `useGLTF` caches the parsed scene graph, so
    // creating a dedicated instance per zone prevents state from leaking across
    // remounts.
    let physical = registry.get(zone.id)
    if (!physical) {
      const source = material as THREE.MeshStandardMaterial
      physical = new THREE.MeshPhysicalMaterial({
        name: source.name,
        color: source.color.clone(),
        roughness: source.roughness,
        metalness: source.metalness,
      })
      registry.set(zone.id, physical)
    }

    mesh.material = physical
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

export function getMaterial(zone: ZoneId): THREE.MeshPhysicalMaterial | undefined {
  return registry.get(zone)
}

/**
 * Materials are ours to dispose — react-three-fiber only auto-disposes objects
 * it created itself, and these are dedicated instances created in
 * `buildRegistry`. Procedural `normalMap` and `roughnessMap` textures are
 * cached singletons owned by `proceduralTextures.ts`, so we detach rather than
 * disposing them here (avoiding stale disposed textures across StrictMode
 * remounts or zones sharing a finish).
 */
export function disposeRegistry() {
  for (const material of registry.values()) {
    material.map?.dispose()
    material.metalnessMap?.dispose()
    material.aoMap?.dispose()
    material.normalMap = null
    material.roughnessMap = null
    material.dispose()
  }
  registry.clear()
}
