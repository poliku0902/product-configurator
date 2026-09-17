export type ViewId = 'hero' | 'front' | 'profile' | 'detail' | 'top'

export interface ViewDef {
  id: ViewId
  label: string
  /**
   * Camera *direction* anchor in world space. The framing solver scales the
   * distance from target to this point, so the numbers set the angle and the
   * solver decides how far back to sit.
   */
  pos: [number, number, number]
  /** Look-at point in world space, and the centre of the focus box. */
  target: [number, number, number]
  /**
   * FOV is part of the shot, not a fixed camera property. 30–32 compresses the
   * perspective and flatters the product; 35 reads more natural.
   */
  fov: number
  /**
   * Half-extents of the region that must stay in frame, centred on the target.
   * Omit to frame the whole product (`PRODUCT.halfExtents`).
   *
   * This is what makes responsive framing derived rather than hand-tuned: the
   * solver in `lib/framing` projects these eight corners into camera space and
   * solves for the distance exactly. A close-up frames a 0.3-unit box, not the
   * whole product, so it gets close without guessing.
   */
  focusHalf?: [number, number, number]
}

export const VIEWS: readonly ViewDef[] = [
  {
    id: 'hero',
    label: 'Hero',
    pos: [1.7, 0.8, 2.25],
    target: [0, 0, 0],
    fov: 35,
  },
  {
    id: 'front',
    label: 'Front',
    pos: [0, 0.05, 2.9],
    target: [0, 0, 0],
    fov: 35,
  },
  {
    id: 'profile',
    label: 'Profile',
    pos: [3.05, 0.05, 0.05],
    target: [0, 0, 0],
    fov: 32,
  },
  {
    id: 'detail',
    label: 'Detail',
    pos: [1.15, -0.02, 0.78],
    // The hinge where the headband meets the yoke, and the driver grille —
    // the parts that show off the brushed-metal finish. Framed slightly wide
    // so the cup reads as context rather than an accidental crop.
    target: [0.74, -0.22, 0],
    fov: 32,
    focusHalf: [0.19, 0.28, 0.17],
  },
  {
    id: 'top',
    label: 'Top',
    pos: [0.2, 2.6, 1.0],
    target: [0, 0, 0],
    fov: 32,
  },
]

export const VIEW_BY_ID: ReadonlyMap<ViewId, ViewDef> = new Map(VIEWS.map((v) => [v.id, v]))

export function viewById(id: ViewId): ViewDef {
  const view = VIEW_BY_ID.get(id)
  if (!view) throw new Error(`Unknown view: ${id}`)
  return view
}

export const VIEW_IDS = VIEWS.map((v) => v.id)
