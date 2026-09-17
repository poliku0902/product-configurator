import { useEffect } from 'react'
import { useGLTF } from '@react-three/drei'
import { PRODUCT, ZONES } from '../../config/product.manifest'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { applyZone } from '../../three/applyZone'
import { buildRegistry, disposeRegistry } from '../../three/materialRegistry'

/**
 * Loads the product and hands its materials to the registry.
 *
 * `useGLTF` caches the parsed scene graph globally, so the effect below has to
 * be safe to run twice (React StrictMode does exactly that): `buildRegistry`
 * clones materials rather than mutating the cached originals, and the cleanup
 * disposes only those clones.
 */
export function ProductModel() {
  const { scene } = useGLTF(PRODUCT.model)

  useEffect(() => {
    buildRegistry(scene)

    // Push the boot configuration onto the freshly created materials. The
    // URL/localStorage snapshot is already in the store by the time this runs,
    // so there is no flash of default colours.
    const { zones } = useConfiguratorStore.getState()
    for (const zone of ZONES) applyZone(zone.id, zones[zone.id])

    return () => disposeRegistry()
  }, [scene])

  return (
    <primitive
      object={scene}
      // The asset is authored at origin, normalised to a longest axis of 1.6.
      position={[0, 0, 0]}
    />
  )
}

useGLTF.preload(PRODUCT.model)
