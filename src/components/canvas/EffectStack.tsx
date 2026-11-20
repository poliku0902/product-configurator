import { Bloom, EffectComposer, Noise, SMAA, Vignette } from '@react-three/postprocessing'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'

/**
 * Post-processing.
 *
 * Note that the Canvas runs with `antialias: false`. Once you render through a
 * composer, the scene goes to an offscreen buffer and MSAA on the default
 * framebuffer does nothing but cost you — SMAA in this stack does the work.
 *
 * Bloom is thresholded rather than global: bloom everything and it reads as a
 * 2012 lens-flare preset. Here it should only catch the citrus accent ring and
 * the specular hits on brushed metal.
 */
export function EffectStack() {
  const quality = useConfiguratorStore((state) => state.ui.quality)
  const theme = useConfiguratorStore((state) => state.ui.theme)

  if (quality === 'low') {
    return (
      <EffectComposer multisampling={0}>
        <SMAA />
      </EffectComposer>
    )
  }

  return (
    <EffectComposer multisampling={0}>
      <Bloom
        intensity={theme === 'dark' ? 0.34 : 0.16}
        luminanceThreshold={0.9}
        luminanceSmoothing={0.22}
        mipmapBlur
        radius={0.54}
      />
      <Vignette offset={0.28} darkness={theme === 'dark' ? 0.52 : 0.14} />
      <Noise premultiply opacity={theme === 'dark' ? 0.032 : 0.015} />
      <SMAA />
    </EffectComposer>
  )
}
