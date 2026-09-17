import { useEffect, useRef, type ComponentRef } from 'react'
import { CameraControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import type { PerspectiveCamera } from 'three'
import { VIEW_BY_ID } from '../../config/views'
import { PRODUCT } from '../../config/product.manifest'
import { frameView } from '../../lib/framing'
import { useReducedMotion } from '../../lib/useReducedMotion'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'

/**
 * Animated camera transitions between view presets.
 *
 * Two things make this work in a demand-driven render loop:
 *
 * 1. Damped motion needs *continuous* frames, and demand mode won't supply
 *    them. The rig flips `frameloop` to 'always' for the duration of a
 *    transition and hands it back afterwards. This is the single most common
 *    "why is my camera animation frozen" bug in demand mode.
 * 2. Transitions are interruptible. Grabbing the model mid-flight cancels the
 *    move and returns control — a camera you can't interrupt feels broken.
 */
export function CameraRig() {
  const controlsRef = useRef<ComponentRef<typeof CameraControls>>(null)
  const view = useConfiguratorStore((state) => state.view)
  const reducedMotion = useReducedMotion()

  const invalidate = useThree((state) => state.invalidate)
  const setFrameloop = useThree((state) => state.setFrameloop)
  const element = useThree((state) => state.gl.domElement)
  const aspect = useThree((state) => state.size.width / state.size.height)

  // Read by the transition effect without making aspect a dependency of it —
  // a resize should re-frame, not re-animate.
  const aspectRef = useRef(aspect)
  aspectRef.current = aspect

  const transition = useRef(0)
  const framedOnce = useRef(false)

  /* Frame on mount and on resize. Instant: a resize must not animate. */
  useEffect(() => {
    const controls = controlsRef.current
    if (!controls) return

    const current = VIEW_BY_ID.get(useConfiguratorStore.getState().view)
    if (!current) return
    const framed = frameView(current, aspect, PRODUCT.halfExtents)

    if (!framedOnce.current) {
      framedOnce.current = true
      // Start slightly further out and let the first view transition pull in, so
      // the product reveals itself rather than just appearing. Kept close to the
      // final framing on purpose: camera-controls' transition duration scales
      // with distance travelled, and a long intro also keeps the render loop in
      // 'always' mode for its whole duration.
      controls.setLookAt(
        framed.position[0] * 1.16,
        framed.position[1] * 1.16 + 0.14,
        framed.position[2] * 1.16,
        framed.target[0],
        framed.target[1],
        framed.target[2],
        false,
      )
      return
    }

    controls.setLookAt(...framed.position, ...framed.target, false)
    invalidate()
  }, [aspect, invalidate])

  /* Animate whenever the view changes. */
  useEffect(() => {
    const controls = controlsRef.current
    if (!controls) return

    const definition = VIEW_BY_ID.get(view)
    if (!definition) return

    const framed = frameView(definition, aspectRef.current, PRODUCT.halfExtents)
    const camera = controls.camera as PerspectiveCamera
    camera.fov = definition.fov
    camera.updateProjectionMatrix()

    const id = ++transition.current
    controls.enabled = false
    setFrameloop('always')
    invalidate()

    controls
      .setLookAt(...framed.position, ...framed.target, !reducedMotion)
      .then(() => {
        // A newer transition owns the frameloop now.
        if (transition.current !== id) return
        controls.enabled = true
        setFrameloop('demand')
        invalidate()
      })

    return () => {
      if (transition.current === id) transition.current++
    }
  }, [view, reducedMotion, invalidate, setFrameloop])

  /* Let the user interrupt a transition by grabbing the model. */
  useEffect(() => {
    const controls = controlsRef.current
    if (!controls) return

    const onPointerDown = () => {
      if (controls.enabled) return
      transition.current++
      controls.stop()
      controls.enabled = true
      setFrameloop('demand')
      invalidate()
    }

    // Taken from the renderer rather than the controls: drei's ref type does
    // not surface camera-controls' own `domElement`.
    element.addEventListener('pointerdown', onPointerDown)
    return () => element.removeEventListener('pointerdown', onPointerDown)
  }, [element, invalidate, setFrameloop])

  /* Never leave the render loop stuck on 'always' if we unmount mid-move. */
  useEffect(() => () => setFrameloop('demand'), [setFrameloop])

  return (
    <CameraControls
      ref={controlsRef}
      makeDefault
      minPolarAngle={0.15 * Math.PI}
      maxPolarAngle={0.85 * Math.PI}
      minDistance={0.9}
      maxDistance={7}
      smoothTime={0.45}
      draggingSmoothTime={0.15}
    />
  )
}
