import * as THREE from 'three'
import type { ProceduralMapId } from '../config/finishes'

/**
 * Procedural material maps, generated once on first use and cached.
 *
 * There are no texture files in this project. Normal and roughness maps are
 * synthesised into Uint8Array buffers and uploaded as DataTextures, which
 * keeps the app to a single network asset (the .glb) and lets the finish
 * definitions stay purely numeric.
 *
 * Generation is synchronous — it has to be, because the source is a loop over
 * a 256² buffer, not a fetch. That removes the async texture-cache race
 * (out-of-order swaps) entirely rather than working around it.
 */

const SIZE = 256

/** Deterministic PRNG so every build produces identical maps. */
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Tiling value noise. Sampling at u,v ∈ [0,1) wraps cleanly because the grid
 * is indexed modulo `cells`, so every layer is seamless across the UV repeat.
 */
function valueNoise(cells: number, rng: () => number) {
  const grid = new Float32Array(cells * cells)
  for (let i = 0; i < grid.length; i++) grid[i] = rng()

  const at = (xi: number, yi: number) =>
    grid[(((yi % cells) + cells) % cells) * cells + (((xi % cells) + cells) % cells)]

  return (u: number, v: number) => {
    const x = u * cells
    const y = v * cells
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const fx = x - x0
    const fy = y - y0
    // Smoothstep the interpolants — linear interpolation leaves visible grid lines.
    const sx = fx * fx * (3 - 2 * fx)
    const sy = fy * fy * (3 - 2 * fy)
    const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx
    const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx
    return top + (bottom - top) * sy
  }
}

function fbm(baseCells: number, octaves: number, rng: () => number) {
  const layers = Array.from({ length: octaves }, (_, i) => ({
    noise: valueNoise(baseCells * 2 ** i, rng),
    amplitude: 0.5 ** i,
  }))
  const total = layers.reduce((sum, l) => sum + l.amplitude, 0)
  return (u: number, v: number) => {
    let sum = 0
    for (const layer of layers) sum += layer.noise(u, v) * layer.amplitude
    return sum / total
  }
}

/** Sobel-style central differences: height field in, tangent-space normal out. */
function heightToNormal(height: Float32Array, size: number, strength: number) {
  const data = new Uint8Array(size * size * 4)
  const at = (x: number, y: number) =>
    height[(((y % size) + size) % size) * size + (((x % size) + size) % size)]

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength
      const dy = (at(x, y - 1) - at(x, y + 1)) * strength
      const length = Math.hypot(dx, dy, 1)
      const i = (y * size + x) * 4
      data[i] = ((dx / length) * 0.5 + 0.5) * 255
      data[i + 1] = ((dy / length) * 0.5 + 0.5) * 255
      data[i + 2] = ((1 / length) * 0.5 + 0.5) * 255
      data[i + 3] = 255
    }
  }
  return data
}

/** Single-channel value packed into RGB; roughnessMap reads .g */
function grayscaleToRgb(values: Float32Array, size: number) {
  const data = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(1, values[i])) * 255
    data[i * 4] = v
    data[i * 4 + 1] = v
    data[i * 4 + 2] = v
    data[i * 4 + 3] = 255
  }
  return data
}

function buildLeatherNormal() {
  const rng = mulberry32(0x5eed)
  const grain = fbm(6, 5, rng)
  const pores = fbm(22, 3, rng)
  const height = new Float32Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE
      const v = y / SIZE
      // Large soft creases, sharpened — reads as pebbled hide rather than fog.
      const creases = Math.pow(grain(u, v), 1.6)
      height[y * SIZE + x] = creases * 0.8 + pores(u, v) * 0.2
    }
  }
  return heightToNormal(height, SIZE, 3.2)
}

function buildFabricNormal() {
  const rng = mulberry32(0xfa8c)
  const fuzz = fbm(32, 3, rng)
  const threads = 26
  const height = new Float32Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE
      const v = y / SIZE
      // Plain weave: warp and weft alternate over/under, offset by half a cell.
      const warp = Math.sin(u * Math.PI * 2 * threads)
      const weft = Math.sin(v * Math.PI * 2 * threads)
      const overUnder = Math.sin((u + v) * Math.PI * 2 * threads)
      const weave = (warp * weft) * 0.5 + Math.abs(overUnder) * 0.5
      height[y * SIZE + x] = weave * 0.75 + fuzz(u, v) * 0.25
    }
  }
  return heightToNormal(height, SIZE, 1.9)
}

function buildBrushedRoughness() {
  const rng = mulberry32(0xb2a5)
  // Sampling with a heavily stretched coordinate squashes the noise along U,
  // which is what turns isotropic noise into directional brush streaks.
  const streaks = fbm(4, 4, rng)
  const values = new Float32Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const fine = streaks((x / SIZE) * 1.5, (y / SIZE) * 0.06)
      values[y * SIZE + x] = 0.62 + fine * 0.38
    }
  }
  return grayscaleToRgb(values, SIZE)
}

const BUILDERS: Record<ProceduralMapId, () => Uint8Array> = {
  leatherNormal: buildLeatherNormal,
  fabricNormal: buildFabricNormal,
  brushedRoughness: buildBrushedRoughness,
}

const cache = new Map<ProceduralMapId, THREE.DataTexture>()

export function getProceduralMap(id: ProceduralMapId, repeat: number): THREE.DataTexture {
  const cached = cache.get(id)
  if (cached) return cached

  const texture = new THREE.DataTexture(BUILDERS[id](), SIZE, SIZE, THREE.RGBAFormat)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(repeat, repeat)
  texture.anisotropy = 4
  // DataTexture defaults to no mipmaps + NearestFilter, which aliases badly on
  // a curved surface at a distance. These maps are linear data — normal and
  // roughness — so colourSpace stays NoColorSpace on purpose.
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true

  cache.set(id, texture)
  return texture
}

export function disposeProceduralMaps() {
  for (const texture of cache.values()) texture.dispose()
  cache.clear()
}
