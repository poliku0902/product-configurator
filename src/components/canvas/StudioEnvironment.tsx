import { useEffect } from 'react'
import { Environment, Lightformer } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import type { EnvPreset } from '../../store/types'

interface FormerSpec {
  form: 'rect' | 'circle' | 'ring'
  intensity: number
  color: string
  position: [number, number, number]
  scale: number | [number, number, number]
}

/**
 * Lighting rigs built entirely from Lightformer planes.
 *
 * Choosing procedural lightformers over HDRI files keeps the app to a single
 * network asset and makes each preset readable as *lighting craft* rather than
 * an opaque .hdr download. Every former aims at the origin by default, which is
 * also the product's centre.
 */
const RIGS: Record<EnvPreset, FormerSpec[]> = {
  studio: [
    { form: 'rect', intensity: 3.2, color: '#ffffff', position: [0, 4.5, 0.8], scale: [6, 4, 1] },
    { form: 'rect', intensity: 2.1, color: '#ffffff', position: [-4.2, 1.5, 1.8], scale: [2.8, 5.2, 1] },
    { form: 'rect', intensity: 1.6, color: '#eef3ff', position: [4.2, 1.4, -1.2], scale: [2.6, 5.2, 1] },
    // High-contrast grazing strip to catch earcup bevels and C-yoke curvature
    { form: 'rect', intensity: 4.2, color: '#ffffff', position: [2.8, 2.6, 2.9], scale: [0.55, 4.2, 1] },
    { form: 'rect', intensity: 0.75, color: '#dce8ff', position: [0, -2.5, 0.4], scale: [6, 6, 1] },
    { form: 'ring', intensity: 2.8, color: '#ffffff', position: [-2.2, 2.6, 2.6], scale: 2.0 },
  ],
  softbox: [
    { form: 'rect', intensity: 2.9, color: '#fff6ec', position: [0, 4.2, 1.2], scale: [8, 6, 1] },
    { form: 'rect', intensity: 1.8, color: '#ffffff', position: [3.6, 0.6, 2.4], scale: [4.5, 6, 1] },
    { form: 'rect', intensity: 1.3, color: '#eef4ff', position: [-3.6, 0.8, -1.6], scale: [4.5, 6, 1] },
    { form: 'rect', intensity: 3.4, color: '#fffaf2', position: [-2.4, 2.8, 2.8], scale: [0.7, 4.5, 1] },
    { form: 'rect', intensity: 0.9, color: '#ffffff', position: [0, -2.6, 1], scale: [7, 7, 1] },
  ],
  sunset: [
    { form: 'rect', intensity: 4.8, color: '#ff9a3c', position: [-4.5, 0.8, 2.2], scale: [3, 2.6, 1] },
    { form: 'rect', intensity: 2.1, color: '#ff6a2a', position: [3.8, 1.6, -2.4], scale: [3.8, 3.2, 1] },
    { form: 'rect', intensity: 4.2, color: '#ffd29d', position: [2.6, 2.4, 2.8], scale: [0.5, 3.8, 1] },
    { form: 'rect', intensity: 1.1, color: '#5a7fd6', position: [0, 3.8, -3], scale: [7, 5, 1] },
    { form: 'rect', intensity: 0.55, color: '#4a3520', position: [0, -2.2, 0], scale: [7, 7, 1] },
  ],
  rim: [
    { form: 'rect', intensity: 0.42, color: '#ffffff', position: [0, 3.2, 0], scale: [6, 6, 1] },
    { form: 'ring', intensity: 6.8, color: '#ffffff', position: [0, 1.2, -3.2], scale: 2.6 },
    { form: 'rect', intensity: 2.6, color: '#9fc4ff', position: [-3.4, 0.5, -2.2], scale: [2.2, 4.2, 1] },
    { form: 'rect', intensity: 2.6, color: '#ffc79f', position: [3.4, 0.5, -2.2], scale: [2.2, 4.2, 1] },
    { form: 'rect', intensity: 3.6, color: '#ffffff', position: [2.4, 2.0, 2.6], scale: [0.4, 3.6, 1] },
  ],
}

/**
 * Scales the baked environment. `scene.environmentIntensity` is a shader
 * uniform, so this is free — no need to re-bake the cubemap when the slider
 * moves, which a `key`-based remount would have forced.
 */
function EnvironmentIntensity({ value }: { value: number }) {
  const scene = useThree((state) => state.scene)
  const invalidate = useThree((state) => state.invalidate)

  useEffect(() => {
    scene.environmentIntensity = value
    invalidate()
  }, [scene, value, invalidate])

  return null
}

export function StudioEnvironment() {
  const preset = useConfiguratorStore((state) => state.lighting.preset)
  const intensity = useConfiguratorStore((state) => state.lighting.intensity)

  return (
    <>
      {/* The key remounts on preset change so the cubemap is re-baked once. */}
      <Environment key={preset} resolution={512} frames={1} background={false}>
        {RIGS[preset].map((former, index) => (
          <Lightformer
            key={index}
            form={former.form}
            intensity={former.intensity}
            color={former.color}
            position={former.position}
            scale={former.scale}
            target={[0, 0, 0]}
          />
        ))}
      </Environment>
      <EnvironmentIntensity value={intensity} />
    </>
  )
}
