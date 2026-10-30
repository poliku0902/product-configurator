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
 * Industrial design:
 *   Machined Studio Reference — lathe-profiled beveled earcups with recessed
 *   concentric acoustic backplates and inner angled driver baffles, sculpted
 *   memory-foam earpads, dual-arm wishbone C-yokes with accented pivot bosses,
 *   telescoping slider collars, and a contoured headband arch with a plush
 *   underside comfort cushion.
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
const TARGET_SIZE = 1.6

// Elliptical headband arch parameters: x(t) = ARCH_RX * sin(t), y(t) = ARCH_Y0 + ARCH_RY * cos(t)
const ARCH_RX = 0.945
const ARCH_RY = 0.955
const ARCH_Y0 = 0.055

// Earcup center and natural ~11° inward ergonomic cant at the bottom
const CUP_X = 0.855
const CUP_Y = -0.555
const CUP_TILT = 0.192 // radians (~11 deg)

/**
 * Transform a geometry authored in the earcup's local coordinate frame into
 * world space for `side` (+1 = right cup, -1 = left cup).
 *
 * Local earcup frame convention (matching THREE.LatheGeometry):
 *   +Y_local = outward along the cup axis (away from the head)
 *   -Y_local = inward toward the wearer's head (earpad side)
 *   +X_local = upward along the cup toward the yoke/headband
 *   +Z_local = forward (+Z for right cup, -Z for left cup, preserving +1 determinant)
 */
function placeInCup(geo, side) {
  const rotZ = side * -(Math.PI / 2 - CUP_TILT)
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rotZ)
  if (side === -1) {
    const flipY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)
    q.multiply(flipY)
  }
  const mat = new THREE.Matrix4().compose(
    new THREE.Vector3(side * CUP_X, CUP_Y, 0),
    q,
    new THREE.Vector3(1, 1, 1),
  )
  geo.applyMatrix4(mat)
  return geo
}

/**
 * Build a smooth LatheGeometry with arc-length normalized UVs so procedural
 * normal and roughness textures have isotropic, seam-free scale across curved
 * bevels, pads, and concentric rings.
 *
 * Winding rule for THREE.LatheGeometry:
 *   For a profile step (dr, dy), the outward normal in (r, y) is (dy, -dr):
 *     - Moving +y (dy > 0) points the normal radially outward (+r)
 *     - Moving -r (dr < 0) points the normal axially outward (+Y_local)
 *     - Moving +r (dr > 0) points the normal axially inward (-Y_local)
 */
function buildLathe(coords, segments = 64, uWraps = 1) {
  const points = coords.map(([r, y]) => new THREE.Vector2(r, y))
  const geo = new THREE.LatheGeometry(points, segments)

  const arcLengths = [0]
  let totalArc = 0
  let maxRadius = 0.05
  for (let i = 0; i < points.length; i++) {
    if (points[i].x > maxRadius) maxRadius = points[i].x
    if (i > 0) {
      totalArc += points[i].distanceTo(points[i - 1])
      arcLengths.push(totalArc)
    }
  }

  const refCircumference = Math.max(0.25, 2 * Math.PI * maxRadius)
  const vScale = (totalArc / refCircumference) * uWraps

  const uv = geo.attributes.uv
  const ringCount = segments + 1
  const profileCount = points.length
  for (let i = 0; i < ringCount; i++) {
    const u = (i / segments) * uWraps
    for (let j = 0; j < profileCount; j++) {
      const idx = i * profileCount + j
      const v = totalArc > 0 ? (arcLengths[j] / totalArc) * vScale : 0
      uv.setXY(idx, u, v)
    }
  }
  uv.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

/**
 * Sweeps a closed 2D cross-section along a 3D spine curve with a right-handed
 * frame (T, N, B = T × N) and guarantees outward-pointing normals.
 */
function buildSweptSolid({
  sampleSpine,
  sampleSection,
  stepsU = 48,
  stepsV = 24,
  capEnds = true,
  uTile = 2,
  vTile = 1,
}) {
  const spinePts = []
  const spineNormals = []
  const spineBinormals = []
  const spineArc = [0]

  for (let i = 0; i <= stepsU; i++) {
    const u = i / stepsU
    spinePts.push(sampleSpine(u))
  }

  for (let i = 0; i <= stepsU; i++) {
    const prev = spinePts[Math.max(0, i - 1)]
    const next = spinePts[Math.min(stepsU, i + 1)]
    const tangent = new THREE.Vector3().subVectors(next, prev).normalize()
    const ref =
      Math.abs(tangent.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)
    // Right-handed basis: N = ref × T, B = T × N so det([T, N, B]) = +1
    const normal = new THREE.Vector3().crossVectors(ref, tangent).normalize()
    const binormal = new THREE.Vector3().crossVectors(tangent, normal).normalize()

    spineNormals.push(normal)
    spineBinormals.push(binormal)
    if (i > 0) {
      spineArc.push(spineArc[i - 1] + spinePts[i].distanceTo(spinePts[i - 1]))
    }
  }

  const totalLength = spineArc[stepsU] || 1
  const positions = []
  const uvs = []
  const indices = []

  const ringStride = stepsV + 1
  for (let i = 0; i <= stepsU; i++) {
    const u = i / stepsU
    const uCoord = (spineArc[i] / totalLength) * uTile
    const origin = spinePts[i]
    const N = spineNormals[i]
    const B = spineBinormals[i]

    for (let j = 0; j <= stepsV; j++) {
      const v = j / stepsV
      const [localN, localB] = sampleSection(u, v * Math.PI * 2)
      const px = origin.x + N.x * localN + B.x * localB
      const py = origin.y + N.y * localN + B.y * localB
      const pz = origin.z + N.z * localN + B.z * localB
      positions.push(px, py, pz)
      uvs.push(uCoord, v * vTile)
    }
  }

  // With right-handed (T, N, B), (i+1 - i) is +T and (j+1 - j) is +B,
  // so (a, d, b) has normal B × T = -N unless wound (a, b, d) which gives T × B = -N?
  // Wait: T × N = B => B × T = N! So (d - a) × (b - a) = B × T = +N!
  // That means triangle (a, d, b) and (b, d, c) has outward normal +N!
  for (let i = 0; i < stepsU; i++) {
    for (let j = 0; j < stepsV; j++) {
      const a = i * ringStride + j
      const b = (i + 1) * ringStride + j
      const c = (i + 1) * ringStride + (j + 1)
      const d = i * ringStride + (j + 1)
      indices.push(a, d, b, b, d, c)
    }
  }

  if (capEnds) {
    for (const endIdx of [0, stepsU]) {
      const center = spinePts[endIdx]
      const centerVertIdx = positions.length / 3
      positions.push(center.x, center.y, center.z)
      uvs.push(0.5, 0.5)

      const ringOffset = endIdx * ringStride
      for (let j = 0; j < stepsV; j++) {
        const v0 = ringOffset + j
        const v1 = ringOffset + j + 1
        if (endIdx === 0) {
          indices.push(centerVertIdx, v0, v1)
        } else {
          indices.push(centerVertIdx, v1, v0)
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Superellipse / stadium cross-section helper for contoured bands and collars. */
function stadiumSection(halfRadial, halfWidthZ, power = 2.6, crownGroove = 0) {
  return (angle) => {
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const r = Math.sign(c) * Math.pow(Math.abs(c), 2 / power) * halfRadial
    const z = Math.sign(s) * Math.pow(Math.abs(s), 2 / power) * halfWidthZ
    const groove =
      crownGroove > 0 && c > 0.25 ? -crownGroove * Math.pow(Math.cos(s * Math.PI * 0.9), 2) * c : 0
    return [r + groove, z]
  }
}

const ZONES = {
  Shell_Mat: [],
  Pad_Mat: [],
  Band_Mat: [],
  Metal_Mat: [],
  Accent_Mat: [],
}

/* ================================================================== *
 * 1. HEADBAND OUTER ARCH (Band_Mat) & UNDERSIDE COMFORT PAD (Pad_Mat)
 * ================================================================== */
const BAND_MAX_THETA = 1.47 // ~84.2 deg each side

ZONES.Band_Mat.push(
  buildSweptSolid({
    stepsU: 80,
    stepsV: 28,
    uTile: 3,
    vTile: 1,
    sampleSpine: (u) => {
      const theta = (u * 2 - 1) * BAND_MAX_THETA
      return new THREE.Vector3(
        ARCH_RX * Math.sin(theta),
        ARCH_Y0 + ARCH_RY * Math.cos(theta),
        0,
      )
    },
    sampleSection: (u, angle) => {
      const crownFactor = Math.cos((u * 2 - 1) * (Math.PI * 0.42))
      const halfR = 0.022 + 0.004 * crownFactor
      const halfZ = 0.068 + 0.022 * crownFactor
      return stadiumSection(halfR, halfZ, 2.8, 0.0035)(angle)
    },
  }),
)

// Plush underside comfort pad hugging the inner crown of the headband
const PAD_ARCH_THETA = 1.12
ZONES.Pad_Mat.push(
  buildSweptSolid({
    stepsU: 60,
    stepsV: 24,
    uTile: 2,
    vTile: 1,
    sampleSpine: (u) => {
      const theta = (u * 2 - 1) * PAD_ARCH_THETA
      const taper = Math.sin(u * Math.PI)
      const inset = 0.024 + 0.014 * taper
      return new THREE.Vector3(
        (ARCH_RX - inset) * Math.sin(theta),
        ARCH_Y0 + (ARCH_RY - inset) * Math.cos(theta),
        0,
      )
    },
    sampleSection: (u, angle) => {
      const taper = Math.pow(Math.sin(u * Math.PI), 0.75)
      const quilt = 1 - 0.05 * Math.pow(Math.sin(u * Math.PI * 6), 2)
      const halfR = (0.006 + 0.016 * taper) * quilt
      const halfZ = 0.038 + 0.024 * taper
      return stadiumSection(halfR, halfZ, 2.3)(angle)
    },
  }),
)

/* ================================================================== *
 * 2. PER-SIDE ASSEMBLIES (Left & Right)
 * ================================================================== */
for (const side of [1, -1]) {
  /* ---------------------------------------------------------------- *
   * 2A. Telescoping Slider Collar, Extension Rod & Wishbone C-Yoke
   * ---------------------------------------------------------------- */
  const collarStartTheta = 1.38
  const collarEndTheta = 1.53
  ZONES.Metal_Mat.push(
    buildSweptSolid({
      stepsU: 16,
      stepsV: 24,
      uTile: 1,
      vTile: 1,
      sampleSpine: (u) => {
        const theta = collarStartTheta + u * (collarEndTheta - collarStartTheta)
        return new THREE.Vector3(
          side * ARCH_RX * Math.sin(theta),
          ARCH_Y0 + ARCH_RY * Math.cos(theta),
          0,
        )
      },
      sampleSection: (u, angle) => {
        const lip = Math.sin(u * Math.PI)
        const halfR = 0.027 + 0.003 * lip
        const halfZ = 0.072 + 0.004 * lip
        return stadiumSection(halfR, halfZ, 3.0)(angle)
      },
    }),
  )

  const collarBottom = new THREE.Vector3(
    side * ARCH_RX * Math.sin(collarEndTheta),
    ARCH_Y0 + ARCH_RY * Math.cos(collarEndTheta),
    0,
  )
  const cupUpVec = new THREE.Vector3(-side * Math.sin(CUP_TILT), Math.cos(CUP_TILT), 0)
  const cupOutVec = new THREE.Vector3(side * Math.cos(CUP_TILT), Math.sin(CUP_TILT), 0)
  const cupCenter = new THREE.Vector3(side * CUP_X, CUP_Y, 0)

  const yokeHubCenter = cupCenter
    .clone()
    .addScaledVector(cupUpVec, 0.395)
    .addScaledVector(cupOutVec, 0.018)

  // Cylindrical stainless steel extension rod connecting collar to yoke hub (Metal_Mat)
  ZONES.Metal_Mat.push(
    buildSweptSolid({
      stepsU: 12,
      stepsV: 20,
      uTile: 1,
      vTile: 1,
      sampleSpine: (u) => new THREE.Vector3().lerpVectors(collarBottom, yokeHubCenter, u),
      sampleSection: (_u, angle) => [0.023 * Math.cos(angle), 0.023 * Math.sin(angle)],
    }),
  )

  // Machined central yoke splitter block at yokeHubCenter (Metal_Mat)
  const hubTop = yokeHubCenter.clone().addScaledVector(cupUpVec, 0.032)
  const hubBot = yokeHubCenter.clone().addScaledVector(cupUpVec, -0.028)
  ZONES.Metal_Mat.push(
    buildSweptSolid({
      stepsU: 10,
      stepsV: 22,
      uTile: 1,
      vTile: 1,
      sampleSpine: (u) => new THREE.Vector3().lerpVectors(hubTop, hubBot, u),
      sampleSection: (u, angle) => {
        const swell = Math.sin(u * Math.PI)
        const r = 0.029 + 0.005 * swell
        const z = 0.038 + 0.018 * u
        return stadiumSection(r, z, 2.5)(angle)
      },
    }),
  )

  // Accent trim collar ring right above the yoke splitter block (Accent_Mat)
  const trimTop = hubTop.clone().addScaledVector(cupUpVec, 0.014)
  const trimBot = hubTop.clone().addScaledVector(cupUpVec, -0.004)
  ZONES.Accent_Mat.push(
    buildSweptSolid({
      stepsU: 8,
      stepsV: 22,
      uTile: 1,
      vTile: 1,
      sampleSpine: (u) => new THREE.Vector3().lerpVectors(trimTop, trimBot, u),
      sampleSection: (u, angle) => {
        const bevel = Math.sin(u * Math.PI)
        const r = 0.031 + 0.003 * bevel
        const z = 0.038 + 0.003 * bevel
        return stadiumSection(r, z, 2.5)(angle)
      },
    }),
  )

  // Dual-arm wishbone C-yoke forking forward (+Z) and backward (-Z) around the earcup
  for (const zSign of [1, -1]) {
    const armCurve = new THREE.CatmullRomCurve3([
      hubBot.clone().add(new THREE.Vector3(0, 0, zSign * 0.024)),
      cupCenter
        .clone()
        .addScaledVector(cupUpVec, 0.30)
        .addScaledVector(cupOutVec, 0.021)
        .add(new THREE.Vector3(0, 0, zSign * 0.165)),
      cupCenter
        .clone()
        .addScaledVector(cupUpVec, 0.16)
        .addScaledVector(cupOutVec, 0.025)
        .add(new THREE.Vector3(0, 0, zSign * 0.325)),
      cupCenter
        .clone()
        .addScaledVector(cupUpVec, 0.0)
        .addScaledVector(cupOutVec, 0.026)
        .add(new THREE.Vector3(0, 0, zSign * 0.368)),
    ])

    ZONES.Metal_Mat.push(
      buildSweptSolid({
        stepsU: 28,
        stepsV: 18,
        uTile: 1,
        vTile: 1,
        sampleSpine: (u) => armCurve.getPoint(u),
        sampleSection: (u, angle) => {
          const taper = 1 - 0.15 * u
          const r = 0.016 * taper
          const w = 0.024 * taper
          return stadiumSection(r, w, 2.4)(angle)
        },
      }),
    )

    // Cylindrical pivot barrel turning inward into the earcup shell at z = ±0.368
    const pivotOuter = cupCenter
      .clone()
      .addScaledVector(cupOutVec, 0.026)
      .add(new THREE.Vector3(0, 0, zSign * 0.382))
    const pivotInner = cupCenter
      .clone()
      .addScaledVector(cupOutVec, 0.026)
      .add(new THREE.Vector3(0, 0, zSign * 0.315))

    ZONES.Metal_Mat.push(
      buildSweptSolid({
        stepsU: 6,
        stepsV: 20,
        uTile: 1,
        vTile: 1,
        sampleSpine: (u) => new THREE.Vector3().lerpVectors(pivotInner, pivotOuter, u),
        sampleSection: (_u, angle) => [0.032 * Math.cos(angle), 0.032 * Math.sin(angle)],
      }),
    )

    // Accented pivot boss end-cap on the outer face of each yoke hinge barrel (Accent_Mat)
    const capInner = pivotOuter.clone().add(new THREE.Vector3(0, 0, -zSign * 0.003))
    const capOuter = pivotOuter.clone().add(new THREE.Vector3(0, 0, zSign * 0.008))
    ZONES.Accent_Mat.push(
      buildSweptSolid({
        stepsU: 5,
        stepsV: 20,
        uTile: 1,
        vTile: 1,
        sampleSpine: (u) => new THREE.Vector3().lerpVectors(capInner, capOuter, u),
        sampleSection: (u, angle) => {
          const r = 0.023 * (1 - 0.15 * u)
          return [r * Math.cos(angle), r * Math.sin(angle)]
        },
      }),
    )
  }

  /* ---------------------------------------------------------------- *
   * 2B. Lathe-Profiled Beveled Earcup Housing & Inner Baffle (Shell_Mat)
   *
   * Winding check (n_r, n_y) = (dy, -dr):
   *   - Inner baffle: r increases (0.095 -> 0.332) => n_y < 0 (faces inward -Y)
   *   - Outer cup wall: y increases (-0.012 -> +0.098) => n_r > 0 (faces outward +r)
   *   - Outer lip: r decreases (0.342 -> 0.268) => n_y > 0 (faces outward +Y)
   * ---------------------------------------------------------------- */
  const shellProfile = [
    [0.095, -0.026],
    [0.125, -0.028],
    [0.132, -0.022],
    [0.142, -0.028],
    [0.175, -0.028],
    [0.182, -0.022],
    [0.192, -0.028],
    [0.245, -0.026],
    [0.318, -0.016],
    [0.332, -0.012],
    [0.338, 0.0],
    [0.342, 0.022],
    [0.342, 0.048],
    [0.338, 0.068],
    [0.331, 0.082],
    [0.321, 0.092],
    [0.308, 0.098],
    [0.296, 0.098],
    [0.282, 0.092],
    [0.268, 0.088],
  ]
  ZONES.Shell_Mat.push(placeInCup(buildLathe(shellProfile, 64, 1), side))

  /* ---------------------------------------------------------------- *
   * 2C. Sculpted Memory-Foam Ear Cushion (Pad_Mat)
   *
   * Winding check (n_r, n_y) = (dy, -dr):
   *   - Inner opening wall: y decreases (-0.016 -> -0.092) => n_r < 0 (faces ear cavity)
   *   - Head-contact face: r increases (0.190 -> 0.308) => n_y < 0 (faces head -Y)
   *   - Outer bolster wall: y increases (-0.100 -> -0.010) => n_r > 0 (faces outward +r)
   *   - Mounting lip: r decreases (0.328 -> 0.215) => n_y > 0 (faces shell +Y)
   * ---------------------------------------------------------------- */
  const padProfile = [
    [0.295, -0.012],
    [0.215, -0.016],
    [0.188, -0.025],
    [0.176, -0.045],
    [0.178, -0.070],
    [0.190, -0.092],
    [0.212, -0.105],
    [0.245, -0.110],
    [0.282, -0.108],
    [0.308, -0.100],
    [0.326, -0.086],
    [0.336, -0.066],
    [0.339, -0.042],
    [0.336, -0.022],
    [0.328, -0.010],
    [0.295, -0.012],
  ]
  ZONES.Pad_Mat.push(placeInCup(buildLathe(padProfile, 64, 1), side))

  /* ---------------------------------------------------------------- *
   * 2D. Precision Outer Chamfer Accent Ring (Accent_Mat)
   *
   * Winding check (n_r, n_y) = (dy, -dr):
   *   - Outer bevel & crest: y increases & r decreases (0.314 -> 0.274) => n_r > 0, n_y > 0
   *   - Inner bezel wall: y decreases (0.104 -> 0.090) => n_r < 0
   * ---------------------------------------------------------------- */
  const accentRingProfile = [
    [0.272, 0.090],
    [0.306, 0.092],
    [0.314, 0.100],
    [0.302, 0.110],
    [0.285, 0.112],
    [0.274, 0.104],
    [0.272, 0.090],
  ]
  ZONES.Accent_Mat.push(placeInCup(buildLathe(accentRingProfile, 64, 1), side))

  /* ---------------------------------------------------------------- *
   * 2E. Recessed Concentric-Ring Acoustic Backplate & Driver (Metal_Mat)
   *
   * Winding check (n_r, n_y) = (dy, -dr):
   *   - Backplate faces +Y_local (outward), so r MUST decrease from 0.274 down to 0.001!
   * ---------------------------------------------------------------- */
  const backplateProfile = [
    [0.274, 0.090], // tucks beneath the Accent_Mat ring
    [0.262, 0.096],
    [0.232, 0.098],
    [0.222, 0.091],
    [0.212, 0.098],
    [0.192, 0.098],
    [0.182, 0.091],
    [0.172, 0.098],
    [0.152, 0.098],
    [0.142, 0.091],
    [0.132, 0.098],
    [0.112, 0.098],
    [0.102, 0.091],
    [0.092, 0.098],
    [0.082, 0.093],
    [0.056, 0.093],
    [0.048, 0.098],
    [0.001, 0.098], // center of outer medallion
  ]
  ZONES.Metal_Mat.push(placeInCup(buildLathe(backplateProfile, 64, 1), side))

  // Inner metallic transducer dome faces -Y_local (inward), so r increases from 0.001 to 0.098
  const driverDomeProfile = [
    [0.001, -0.010],
    [0.028, -0.012],
    [0.052, -0.018],
    [0.068, -0.027],
    [0.078, -0.030],
    [0.090, -0.022],
    [0.098, -0.027],
  ]
  ZONES.Metal_Mat.push(placeInCup(buildLathe(driverDomeProfile, 40, 1), side))

  // Bottom mini-XLR / studio cable relief ferrule at the base of the earcup
  const jackStart = cupCenter
    .clone()
    .addScaledVector(cupUpVec, -0.325)
    .addScaledVector(cupOutVec, 0.038)
  const jackEnd = cupCenter
    .clone()
    .addScaledVector(cupUpVec, -0.368)
    .addScaledVector(cupOutVec, 0.038)
  ZONES.Metal_Mat.push(
    buildSweptSolid({
      stepsU: 6,
      stepsV: 16,
      uTile: 1,
      vTile: 1,
      sampleSpine: (u) => new THREE.Vector3().lerpVectors(jackStart, jackEnd, u),
      sampleSection: (u, angle) => {
        const r = 0.022 * (1 - 0.18 * u)
        return [r * Math.cos(angle), r * Math.sin(angle)]
      },
    }),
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

const finalBounds = new THREE.Box3()
const boundingSphere = new THREE.Sphere()
for (const geometry of Object.values(merged)) {
  geometry.applyMatrix4(normalise)
  geometry.computeVertexNormals()
  const normal = geometry.attributes.normal
  for (let i = 0; i < normal.count; i++) {
    const nx = normal.getX(i)
    const ny = normal.getY(i)
    const nz = normal.getZ(i)
    const len = Math.hypot(nx, ny, nz)
    if (len < 1e-6) {
      normal.setXYZ(i, 0, 1, 0)
    } else {
      normal.setXYZ(i, nx / len, ny / len, nz / len)
    }
  }
  normal.needsUpdate = true
  geometry.computeBoundingBox()
  finalBounds.union(geometry.boundingBox)
}
finalBounds.getBoundingSphere(boundingSphere)
const finalSize = finalBounds.getSize(new THREE.Vector3())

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
console.log(
  `  bounds ${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)} → scaled ×${scale.toFixed(3)}`,
)
console.log(
  `  halfExtents [${(finalSize.x / 2).toFixed(4)}, ${(finalSize.y / 2).toFixed(4)}, ${(finalSize.z / 2).toFixed(4)}] · radius ${boundingSphere.radius.toFixed(3)}`,
)
