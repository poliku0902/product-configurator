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
 * a 512² buffer, not a fetch. That removes the async texture-cache race
 * (out-of-order swaps) entirely rather than working around it.
 */

const SIZE = 512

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
    // Quintic smoothstep eliminates second-derivative ridges along cell boundaries.
    const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
    const sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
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

function buildMatteNormal() {
  const rng = mulberry32(0x3a77)
  const microBead = fbm(36, 3, rng)
  const height = new Float32Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      height[y * SIZE + x] = microBead(x / SIZE, y / SIZE)
    }
  }
  return heightToNormal(height, SIZE, 1.4)
}

function buildLeatherNormal() {
  const rng = mulberry32(0x5eed)
  const warpX = fbm(5, 3, rng)
  const warpY = fbm(5, 3, rng)
  const grain = fbm(8, 5, rng)
  const creases = fbm(14, 4, rng)
  const pores = fbm(32, 3, rng)
  const height = new Float32Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE
      const v = y / SIZE
      // Domain-warped pebble cells + sharp valley creases + fine pores.
      const wu = u + (warpX(u, v) - 0.5) * 0.08
      const wv = v + (warpY(u, v) - 0.5) * 0.08
      const pebble = Math.pow(grain(wu, wv), 1.45)
      const valley = 1 - Math.abs(creases(wu, wv) * 2 - 1)
      const shapedValley = Math.pow(valley, 2.2)
      height[y * SIZE + x] = pebble * 0.62 + shapedValley * 0.22 + pores(u, v) * 0.16
    }
  }
  return heightToNormal(height, SIZE, 3.8)
}

function buildFabricNormal() {
  const rng = mulberry32(0xfa8c)
  const fuzz = fbm(40, 3, rng)
  const threads = 32
  const height = new Float32Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE
      const v = y / SIZE
      // Acoustic twill / basket weave with multi-filament yarn profile.
      const warpPhase = u * Math.PI * 2 * threads
      const weftPhase = v * Math.PI * 2 * threads
      const warpCrown = Math.max(0, Math.cos(warpPhase))
      const weftCrown = Math.max(0, Math.cos(weftPhase))
      const crossover = Math.sin((u + v) * Math.PI * threads)
      const weave =
        (crossover >= 0 ? warpCrown * 0.7 + weftCrown * 0.3 : weftCrown * 0.7 + warpCrown * 0.3) *
        (0.85 + 0.15 * Math.cos((u - v) * Math.PI * 2 * threads * 2))
      height[y * SIZE + x] = weave * 0.78 + fuzz(u, v) * 0.22
    }
  }
  return heightToNormal(height, SIZE, 2.4)
}

function buildBrushedField() {
  const rng = mulberry32(0xb2a5)
  // Heavily stretched coordinates squash the noise along V, turning isotropic
  // fBm into continuous directional CNC / brushed metal micro-streaks.
  const coarse = fbm(4, 4, rng)
  const fine = fbm(12, 4, rng)
  const field = new Float32Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE
      const v = y / SIZE
      const s1 = coarse(u * 0.08, v * 2.5)
      const s2 = fine(u * 0.12, v * 5.0)
      field[y * SIZE + x] = s1 * 0.45 + s2 * 0.55
    }
  }
  return field
}

function buildBrushedRoughness() {
  const field = buildBrushedField()
  const values = new Float32Array(SIZE * SIZE)
  for (let i = 0; i < field.length; i++) {
    values[i] = 0.54 + field[i] * 0.42
  }
  return grayscaleToRgb(values, SIZE)
}

function buildBrushedNormal() {
  const field = buildBrushedField()
  return heightToNormal(field, SIZE, 1.85)
}

const BUILDERS: Record<ProceduralMapId, () => Uint8Array> = {
  matteNormal: buildMatteNormal,
  leatherNormal: buildLeatherNormal,
  fabricNormal: buildFabricNormal,
  brushedRoughness: buildBrushedRoughness,
  brushedNormal: buildBrushedNormal,
}

const cache = new Map<string, THREE.DataTexture>()

export function getProceduralMap(id: ProceduralMapId, repeat: number): THREE.DataTexture {
  const key = `${id}:${repeat}`
  const cached = cache.get(key)
  if (cached) return cached

  const texture = new THREE.DataTexture(BUILDERS[id](), SIZE, SIZE, THREE.RGBAFormat)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(repeat, repeat)
  texture.anisotropy = 8
  // DataTexture defaults to no mipmaps + NearestFilter, which aliases badly on
  // a curved surface at a distance. These maps are linear data — normal and
  // roughness — so colourSpace stays NoColorSpace on purpose.
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true

  cache.set(key, texture)
  return texture
}
