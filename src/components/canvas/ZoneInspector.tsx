import { useCallback, type ReactNode } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import type { Mesh, MeshStandardMaterial } from 'three'
import { ZONE_BY_MATERIAL } from '../../config/product.manifest'

/**
 * Dev-only zone inspector.
 *
 * Click any part of the model and it reports the node and material names.
 * Ten lines that save hours of guessing at what Blender actually called things
 * — and the fastest way to confirm the manifest still matches the asset after
 * a re-export.
 *
 * Stripped from production builds by `import.meta.env.DEV`.
 */
export function ZoneInspector({ children }: { children: ReactNode }) {
  const handleClick = useCallback((event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    const mesh = event.object as Mesh
    const material = mesh.material as MeshStandardMaterial
    const zone = ZONE_BY_MATERIAL.get(material.name)

    console.info('[zoneInspector]', {
      node: mesh.name,
      material: material.name,
      zone: zone?.id ?? '— not in manifest —',
      color: `#${material.color.getHexString()}`,
      roughness: material.roughness,
      metalness: material.metalness,
      maps: {
        normal: material.normalMap ? 'yes' : null,
        roughness: material.roughnessMap ? 'yes' : null,
      },
    })
  }, [])

  if (!import.meta.env.DEV) return <>{children}</>

  return <group onClick={handleClick}>{children}</group>
}
