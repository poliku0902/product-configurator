import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { shallow } from 'zustand/shallow'
import { ZONES } from '../../config/product.manifest'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { applyZone } from '../../three/applyZone'

/**
 * The seam between React and the GPU. Renders nothing; its only job is wiring
 * store subscriptions to material mutations.
 *
 * It must live inside <Canvas> so it can reach `invalidate`, which is the other
 * half of the contract: in `frameloop="demand"` nothing renders unless asked.
 *
 * Note what is deliberately *not* here — no component subscribes to `zones` to
 * render something. A swatch click writes to the store, this fires, and one
 * material changes. React never re-renders the scene graph.
 */
export function StoreBridge() {
  const invalidate = useThree((state) => state.invalidate)

  useEffect(() => {
    // One catch-all rather than remembering to invalidate at every call site.
    const unsubscribeAll = useConfiguratorStore.subscribe(() => invalidate())

    const unsubscribeZones = ZONES.map((zone) =>
      useConfiguratorStore.subscribe(
        (state) => state.zones[zone.id],
        (selection) => {
          applyZone(zone.id, selection)
        },
        // The selection is a fresh object on every write, so a reference check
        // would fire even when the values are identical.
        { equalityFn: shallow },
      ),
    )

    return () => {
      unsubscribeAll()
      for (const unsubscribe of unsubscribeZones) unsubscribe()
    }
  }, [invalidate])

  return null
}
