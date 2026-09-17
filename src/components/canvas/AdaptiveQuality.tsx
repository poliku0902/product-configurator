import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { perfSnapshot } from '../../three/perf'

const WINDOW = 90
/** 26 ms ≈ 38 fps. Above this, something has to give. */
const SLOW_FRAME_S = 0.026
/** 18 ms ≈ 55 fps. Below this there's headroom to turn quality back up. */
const FAST_FRAME_S = 0.018
/** Frames to wait after a switch before judging again, so we don't oscillate. */
const COOLDOWN = 240

/**
 * Adaptive quality.
 *
 * drei's <PerformanceMonitor> assumes a continuously rendering scene, which is
 * exactly what `frameloop="demand"` is not — an idle gap between frames would
 * read as a catastrophic frame time and trip a downgrade immediately.
 *
 * So this measures directly, and only counts frames that arrive back-to-back.
 * In demand mode those are precisely the frames produced during a drag or a
 * camera move, which is the only time the frame budget actually matters.
 */
export function AdaptiveQuality() {
  const setQuality = useConfiguratorStore((state) => state.setQuality)
  const invalidate = useThree((state) => state.invalidate)
  const gl = useThree((state) => state.gl)

  const samples = useRef<number[]>([])
  const cooldown = useRef(0)

  useFrame((_, delta) => {
    // An idle gap is not render cost. Ignore it.
    if (delta > 0.1) return

    if (cooldown.current > 0) {
      cooldown.current -= 1
      return
    }

    samples.current.push(delta)
    if (samples.current.length < WINDOW) return

    const sorted = samples.current.slice().sort((a, b) => a - b)
    const p75 = sorted[Math.floor(sorted.length * 0.75)] ?? 0
    const count = sorted.length
    samples.current.length = 0

    const quality = useConfiguratorStore.getState().ui.quality

    // Publish the measurement before deciding, so the overlay shows the number
    // that actually drove the decision.
    perfSnapshot.p75FrameMs = p75 * 1000
    perfSnapshot.sampleCount = count
    perfSnapshot.drawCalls = gl.info.render.calls
    perfSnapshot.triangles = gl.info.render.triangles
    perfSnapshot.geometries = gl.info.memory.geometries
    perfSnapshot.textures = gl.info.memory.textures
    perfSnapshot.programs = gl.info.programs?.length ?? 0
    perfSnapshot.quality = quality

    if (p75 > SLOW_FRAME_S && quality === 'high') {
      setQuality('low')
      cooldown.current = COOLDOWN
    } else if (p75 < FAST_FRAME_S && quality === 'low') {
      setQuality('high')
      cooldown.current = COOLDOWN
    }

    invalidate()
  })

  return null
}
