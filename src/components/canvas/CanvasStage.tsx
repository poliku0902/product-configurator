import { Suspense, useEffect } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { attachDebugHandle } from '../../three/debugHandle'
import { ProgressReporter } from './ProgressReporter'
import { Scene } from './Scene'
import { StoreBridge } from './StoreBridge'

/**
 * The clear colour is set on the renderer rather than via `<color attach>` on
 * the scene, because a scene background is tone-mapped and would drift from the
 * CSS token it's supposed to match. Clear colour is applied verbatim.
 *
 * The alpha is 0, not 1, and that matters: drei's <ContactShadows> renders the
 * scene into an RGBA render target to build its depth map, and clears it with
 * the renderer's current clear colour. An opaque clear fills that target's
 * "empty space" with alpha 1, so the shadow plane renders as a solid near-black
 * rectangle and its far edge shows up as a faint horizon line across the
 * background. The canvas itself is opaque regardless, because the context is
 * created with `alpha: false`.
 */
function Backdrop() {
  const theme = useConfiguratorStore((state) => state.ui.theme)
  const gl = useThree((state) => state.gl)
  const invalidate = useThree((state) => state.invalidate)

  useEffect(() => {
    gl.setClearColor(theme === 'dark' ? '#0b0b0a' : '#f5f3ee', 0)
    invalidate()
  }, [gl, theme, invalidate])

  return null
}

export function CanvasStage() {
  const quality = useConfiguratorStore((state) => state.ui.quality)

  return (
    <div className="absolute inset-0">
      <Canvas
        // Nothing renders unless something asks it to. Idle GPU drops to ~0%.
        frameloop="demand"
        dpr={quality === 'high' ? [1, 2] : [1, 1]}
        shadows
        gl={{
          // MSAA is pointless through a composer — SMAA handles edges instead.
          antialias: false,
          alpha: false,
          stencil: false,
          powerPreference: 'high-performance',
        }}
        camera={{ fov: 35, near: 0.1, far: 60, position: [2.4, 1.4, 3.1] }}
        onCreated={(state) => {
          const { gl, scene, camera, invalidate } = state
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.toneMappingExposure = 1.05
          attachDebugHandle({
            gl,
            scene,
            camera,
            invalidate,
            getFrameloop: () => state.get().frameloop,
          })
        }}
      >
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
        <ProgressReporter />
        <StoreBridge />
        <Backdrop />
      </Canvas>
    </div>
  )
}
