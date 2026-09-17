import type { FinishId } from './finishes'

export type ZoneId = 'shell' | 'pads' | 'band' | 'hardware' | 'accent'

export interface ZoneDef {
  id: ZoneId
  label: string
  /** `material.name` in the glTF. The single contract between asset and code. */
  material: string
  /** 'color+finish' also gets the finish picker; 'color' is colour-only. */
  kind: 'color+finish' | 'color'
  defaultColor: string
  defaultFinish: FinishId
  note: string
}

/**
 * Every UI section, camera-facing label and material lookup is generated from
 * this array. Adding a sixth zone means adding an entry here — not writing a
 * component. If the zone list and the asset ever drift apart, the console warns
 * on load (see `buildRegistry`).
 */
export const ZONES: readonly ZoneDef[] = [
  {
    id: 'shell',
    label: 'Shell',
    material: 'Shell_Mat',
    kind: 'color+finish',
    defaultColor: '#8b5a2b',
    defaultFinish: 'leather',
    note: 'Outer ear cup',
  },
  {
    id: 'pads',
    label: 'Ear pads',
    material: 'Pad_Mat',
    kind: 'color+finish',
    defaultColor: '#2e3135',
    defaultFinish: 'fabric',
    note: 'Cushion against the head',
  },
  {
    id: 'band',
    label: 'Headband',
    material: 'Band_Mat',
    kind: 'color+finish',
    defaultColor: '#1b2430',
    defaultFinish: 'leather',
    note: 'Arc over the crown',
  },
  {
    id: 'hardware',
    label: 'Hardware',
    material: 'Metal_Mat',
    kind: 'color+finish',
    defaultColor: '#8e9297',
    defaultFinish: 'brushed',
    note: 'Hinges and driver grille',
  },
  {
    id: 'accent',
    label: 'Accent',
    material: 'Accent_Mat',
    kind: 'color',
    defaultColor: '#ff7a00',
    defaultFinish: 'matte',
    note: 'Ring on the outer face',
  },
]

export const PRODUCT = {
  id: 'aura-one',
  name: 'AURA One',
  tagline: 'Over-ear studio headphones',
  model: '/models/aura-one.glb',
  /**
   * Half-extents of the asset's bounding box, in world units. The build script
   * normalises the longest axis to 1.6 and centres the model on the origin, so
   * these are stable and the framing solver can be exact rather than a guess.
   */
  halfExtents: [0.8, 0.7575, 0.2585] as [number, number, number],
  /**
   * Bounding-sphere radius, used to fit the shadow camera. Three's default
   * frustum is ±5, which spends most of the shadow map on empty space.
   */
  radius: 1.15,
  cameraTarget: [0, 0, 0] as [number, number, number],
  basePrice: 6490,
  currency: '₱',
} as const

export const ZONE_IDS = ZONES.map((z) => z.id)

export function zoneById(id: ZoneId): ZoneDef {
  const zone = ZONES.find((z) => z.id === id)
  if (!zone) throw new Error(`Unknown zone: ${id}`)
  return zone
}

/** material.name → zone, built once for the registry traversal. */
export const ZONE_BY_MATERIAL: ReadonlyMap<string, ZoneDef> = new Map(
  ZONES.map((z) => [z.material, z]),
)
