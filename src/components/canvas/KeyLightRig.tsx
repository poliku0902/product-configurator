import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { PRODUCT } from '../../config/product.manifest'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'

/**
 * The user-controlled key light.
 *
 * Azimuth and elevation are spherical coordinates around the product, so the
 * lighting panel can offer a drag handle instead of two abstract sliders. The
 * shadow camera's orthographic frustum is fitted to the model's known radius —
 * three's default ±5 wastes most of the shadow map's resolution on empty space.
 */
export function KeyLightRig() {
  const azimuth = useConfiguratorStore((state) => state.lighting.azimuth)
  const elevation = useConfiguratorStore((state) => state.lighting.elevation)
  const accent = useConfiguratorStore((state) => state.lighting.accent)
  const accentStrength = useConfiguratorStore((state) => state.lighting.accentStrength)
  const quality = useConfiguratorStore((state) => state.ui.quality)
  const invalidate = useThree((state) => state.invalidate)

  const position = useMemo<[number, number, number]>(() => {
    const az = (azimuth * Math.PI) / 180
    const el = (elevation * Math.PI) / 180
    const radius = 4
    return [
      radius * Math.cos(el) * Math.sin(az),
      radius * Math.sin(el),
      radius * Math.cos(el) * Math.cos(az),
    ]
  }, [azimuth, elevation])

  useEffect(() => {
    invalidate()
  }, [position, accent, accentStrength, quality, invalidate])

  const shadowMapSize = quality === 'high' ? 2048 : 1024
  // A little margin so the softest edge of the penumbra isn't clipped.
  const frustum = PRODUCT.radius * 1.25

  return (
    <>
      <directionalLight
        castShadow
        position={position}
        intensity={2.6}
        color="#fffaf4"
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-bias={-0.0006}
        shadow-normalBias={0.018}
        shadow-camera-near={0.5}
        shadow-camera-far={14}
        shadow-camera-left={-frustum}
        shadow-camera-right={frustum}
        shadow-camera-top={frustum}
        shadow-camera-bottom={-frustum}
      />
      {/* Accent rim on the opposite side — the "product photography" trick that
          separates the silhouette from the background. */}
      <pointLight
        position={[-position[0] * 0.85, 0.5, -position[2] * 0.85]}
        intensity={accentStrength * 9}
        color={accent}
        distance={9}
        decay={2}
      />
    </>
  )
}
