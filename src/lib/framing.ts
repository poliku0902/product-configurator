import { Vector3 } from 'three'
import type { ViewDef } from '../config/views'

/** Breathing room around the framed region, so nothing touches the frame edge. */
const MARGIN = 1.04

/**
 * The solver returns the *minimum* distance that fits. Multiplying it back out
 * leaves the product filling roughly 85% of the frame instead of pressed
 * against all four edges, which reads as a product shot rather than a crop.
 */
const BREATHING_ROOM = 1.14

const WORLD_UP = new Vector3(0, 1, 0)
const FALLBACK_UP = new Vector3(0, 0, 1)

export interface FramedView {
  position: [number, number, number]
  target: [number, number, number]
  distance: number
}

/**
 * Solve for the camera distance that keeps a view's focus region inside the
 * frustum, then place the camera along the authored direction.
 *
 * The earlier version of this fitted half-extents at the *target* plane, which
 * is an orthographic assumption applied to a perspective camera. It was wrong
 * in a way that only showed up on screen: in Profile view the earcup sits ~0.7
 * units nearer the camera than the origin, so it projected about 26% larger
 * than predicted and fell off the bottom of the frame.
 *
 * This version projects the eight corners of the focus box into camera space
 * and solves exactly. For a corner at offset `rel` from the target, with `pz0`
 * its depth offset along the view axis, `px`/`py` its perpendicular offsets:
 *
 *     depth from camera  pz = d − pz0
 *     inside frustum     |px| ≤ tanH · pz   and   |py| ≤ tanV · pz
 *   ⇒ d ≥ |px| / tanH + pz0   and   d ≥ |py| / tanV + pz0
 *
 * The answer is the maximum over all eight corners. Nothing here depends on
 * aspect for the vertical term, and the horizontal term scales with 1/aspect —
 * so portrait viewports pull back on their own, with no per-breakpoint table.
 */
export function frameView(
  view: ViewDef,
  aspect: number,
  modelHalf: readonly [number, number, number],
): FramedView {
  const target = new Vector3(...view.target)
  const offset = new Vector3(...view.pos).sub(target)
  const baseDistance = offset.length()

  if (baseDistance === 0 || !Number.isFinite(aspect) || aspect <= 0) {
    return { position: view.pos, target: view.target, distance: baseDistance }
  }

  // Unit vector from the target toward the camera.
  const forward = offset.clone().divideScalar(baseDistance)

  // Camera basis. `forward` is the view axis reversed, so right = up × forward.
  const reference = Math.abs(forward.dot(WORLD_UP)) > 0.999 ? FALLBACK_UP : WORLD_UP
  const right = new Vector3().crossVectors(reference, forward).normalize()
  const up = new Vector3().crossVectors(forward, right).normalize()

  const half = view.focusHalf ?? modelHalf
  const tanV = Math.tan((view.fov * Math.PI) / 360)
  const tanH = tanV * aspect

  let fitDistance = 0
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        // Focus box is centred on the target, so the corner offset *is* `rel`.
        const rel = new Vector3(
          sx * half[0] * MARGIN,
          sy * half[1] * MARGIN,
          sz * half[2] * MARGIN,
        )
        const depthOffset = rel.dot(forward)
        const horizontal = Math.abs(rel.dot(right))
        const vertical = Math.abs(rel.dot(up))

        fitDistance = Math.max(
          fitDistance,
          horizontal / tanH + depthOffset,
          vertical / tanV + depthOffset,
        )
      }
    }
  }

  const distance = Math.max(fitDistance * BREATHING_ROOM, baseDistance * 0.35)

  return {
    position: [target.x + forward.x * distance, target.y + forward.y * distance, target.z + forward.z * distance],
    target: view.target,
    distance,
  }
}
