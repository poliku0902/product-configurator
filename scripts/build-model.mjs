/**
 * Builds `public/models/aura-one.glb` — a self-authored, CC0 over-ear headphone
 * asset with five separately named materials, one per configurable zone.
 *
 * Why generate the asset instead of downloading one:
 *   Free model libraries almost never ship a product with five *separately
 *   named* materials — they arrive merged into one. A configurator is
 *   data-driven off those names, so a single merged material makes the whole
 *   thing impossible. Authoring the asset removes the dependency entirely.
 *
 * Run with: npm run asset
 */
import * as THREE from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/* ------------------------------------------------------------------ *
 * Node shim: GLTFExporter reads its binary chunks back through
 * FileReader, which Node does not implement. Only these two methods are
 * ever called, and only for the binary (GLB) path.
 * ------------------------------------------------------------------ */
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    result = null
    onloadend = null
    onerror = null
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then(
        (buf) => {
          this.result = buf
          this.onloadend?.()
        },
        (err) => this.onerror?.(err),
      )
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then(
        (buf) => {
          const b64 = Buffer.from(buf).toString('base64')
          this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`
          this.onloadend?.()
        },
        (err) => this.onerror?.(err),
      )
    }
  }
}

/* ------------------------------------------------------------------ *
 * Proportions — modelled front-on, +Y up, facing +Z.
 * ------------------------------------------------------------------ */
const BAND_R = 1.0
const BAND_TUBE = 0.052
const CUP_R = 0.34
const CUP_H = 0.115
const CUP_X = 0.92
const CUP_Y = -0.6
const PAD_X = 0.845
const PAD_R = 0.255
const PAD_TUBE = 0.07
const RING_X = 0.985
const RING_R = 0.285
const RING_TUBE = 0.016
const DISC_X = 0.985
const DISC_R = 0.2
const DISC_H = 0.012
const YOKE_X = 0.97
const YOKE_R = 0.036
const YOKE_H = 0.4
const YOKE_Y = -0.16
const TARGET_SIZE = 1.6

/** Apply a transform straight into the geometry so the export has no node hierarchy. */
function place(geo, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  geo.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
      new THREE.Vector3(...scale),
    ),
  )
  return geo
}

const ZONES = {
  Shell_Mat: [],
  Pad_Mat: [],
  Band_Mat: [],
  Metal_Mat: [],
  Accent_Mat: [],
}

// Headband: a half-torus arcing over the top, in the XY plane.
ZONES.Band_Mat.push(place(new THREE.TorusGeometry(BAND_R, BAND_TUBE, 20, 128, Math.PI)))

for (const side of [1, -1]) {
  // Hinge / yoke dropping from the band end down into the cup.
  ZONES.Metal_Mat.push(
    place(new THREE.CylinderGeometry(YOKE_R, YOKE_R * 0.8, YOKE_H, 24, 1), [side * YOKE_X, YOKE_Y, 0]),
  )
  // Ear cup shell — cylinder rotated so its axis runs along X.
  ZONES.Shell_Mat.push(
    place(
      new THREE.CylinderGeometry(CUP_R, CUP_R * 0.94, CUP_H, 72, 1),
      [side * CUP_X, CUP_Y, 0],
      [0, 0, Math.PI / 2],
    ),
  )
  // Ear pad — torus facing inward, toward the head.
  ZONES.Pad_Mat.push(
    place(new THREE.TorusGeometry(PAD_R, PAD_TUBE, 20, 64), [side * PAD_X, CUP_Y, 0], [0, Math.PI / 2, 0]),
  )
  // Accent ring sitting proud of the outer face.
  ZONES.Accent_Mat.push(
    place(
      new THREE.TorusGeometry(RING_R, RING_TUBE, 12, 64),
      [side * RING_X, CUP_Y, 0],
      [0, Math.PI / 2, 0],
    ),
  )
  // Driver grille.
  ZONES.Metal_Mat.push(
    place(
      new THREE.CylinderGeometry(DISC_R, DISC_R, DISC_H, 48, 1),
      [side * DISC_X, CUP_Y, 0],
      [0, 0, Math.PI / 2],
    ),
  )
}

/* ------------------------------------------------------------------ *
 * Merge per zone → exactly five meshes, five materials.
 * ------------------------------------------------------------------ */
const merged = {}
for (const [materialName, geometries] of Object.entries(ZONES)) {
  const geometry = mergeGeometries(geometries, false)
  if (!geometry) throw new Error(`mergeGeometries failed for ${materialName}`)
  merged[materialName] = geometry
}

// Centre on the origin and normalise the longest axis, so camera presets and
// the shadow frustum can be authored against a known radius.
const bounds = new THREE.Box3()
for (const geometry of Object.values(merged)) {
  geometry.computeBoundingBox()
  bounds.union(geometry.boundingBox)
}
const center = bounds.getCenter(new THREE.Vector3())
const size = bounds.getSize(new THREE.Vector3())
const scale = TARGET_SIZE / Math.max(size.x, size.y, size.z)

const normalise = new THREE.Matrix4()
  .makeScale(scale, scale, scale)
  .multiply(new THREE.Matrix4().makeTranslation(-center.x, -center.y, -center.z))

for (const geometry of Object.values(merged)) geometry.applyMatrix4(normalise)

/* ------------------------------------------------------------------ *
 * Materials — these names are the contract the configurator reads.
 * ------------------------------------------------------------------ */
const MATERIAL_DEFS = {
  Shell_Mat: { node: 'AURA_Shell', color: '#8b5a2b', roughness: 0.72, metalness: 0.0 },
  Pad_Mat: { node: 'AURA_Pads', color: '#2e3135', roughness: 0.9, metalness: 0.0 },
  Band_Mat: { node: 'AURA_Band', color: '#1b2430', roughness: 0.72, metalness: 0.0 },
  Metal_Mat: { node: 'AURA_Hardware', color: '#8e9297', roughness: 0.38, metalness: 1.0 },
  Accent_Mat: { node: 'AURA_Accent', color: '#ff7a00', roughness: 0.82, metalness: 0.0 },
}

const scene = new THREE.Scene()
scene.name = 'AURA_One'

let triangles = 0
for (const [materialName, geometry] of Object.entries(merged)) {
  const def = MATERIAL_DEFS[materialName]
  const material = new THREE.MeshStandardMaterial({
    name: materialName,
    color: new THREE.Color(def.color),
    roughness: def.roughness,
    metalness: def.metalness,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = def.node
  scene.add(mesh)
  triangles += (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3
}

/* ------------------------------------------------------------------ *
 * Export
 * ------------------------------------------------------------------ */
const here = dirname(fileURLToPath(import.meta.url))
const outPath = resolve(here, '../public/models/aura-one.glb')

const exporter = new GLTFExporter()
const glb = await exporter.parseAsync(scene, { binary: true, onlyVisible: true })

await mkdir(dirname(outPath), { recursive: true })
await writeFile(outPath, Buffer.from(glb))

const kb = (Buffer.from(glb).byteLength / 1024).toFixed(1)
console.log(`wrote ${outPath}`)
console.log(`  ${Object.keys(merged).length} meshes · ${Object.keys(MATERIAL_DEFS).length} materials`)
console.log(`  ${Math.round(triangles).toLocaleString()} triangles · ${kb} KB`)
console.log(`  bounds ${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)} → scaled ×${scale.toFixed(3)}`)
