import type { Camera, Scene, WebGLRenderer } from 'three'
import { ZONES, type ZoneId } from '../config/product.manifest'
import { renderCounts, resetRenderCounts } from '../lib/instrument'
import { getMaterial } from './materialRegistry'

export interface MaterialState {
  zone: string
  material: string
  color: string
  roughness: number
  metalness: number
  envMapIntensity: number
  normalMap: boolean
  roughnessMap: boolean
  /** Shader recompiles — should stay flat while dragging a colour picker. */
  programVersion: number
}

export interface ScreenBounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export interface FrameSample {
  drawCalls: number
  triangles: number
  /** Distinct 15-bit colour buckets present in the framebuffer. */
  distinctColors: number
  /** Share of pixels meaningfully brighter than black. */
  litPixelRatio: number
  /**
   * Bounding box of lit pixels, normalised to 0–1 with the origin at the
   * top-left. This is how "is the product cropped" gets answered with a number
   * instead of an eyeball: a view whose bounds touch 0 or 1 is clipping.
   */
  bounds: ScreenBounds
  /** FNV-1a hash of the framebuffer — two identical scenes hash identically. */
  pixelHash: string
  width: number
  height: number
}

export interface AuraDebugHandle {
  gl: WebGLRenderer
  scene: Scene
  camera: Camera
  materialState: (zone?: ZoneId) => MaterialState[]
  renderCounts: () => Record<string, number>
  resetRenderCounts: () => void
  frameStats: () => {
    drawCalls: number
    triangles: number
    geometries: number
    textures: number
    programs: number
  }
  /** Current render-loop mode — 'demand' means idle should cost nothing. */
  frameloop: () => string
  /** Total `gl.render()` calls, including those the contact-shadow pass makes. */
  renderFrameCount: () => number
  /**
   * Renders the scene directly to the default framebuffer and reads the pixels
   * back.
   *
   * Needed because `renderer.info` reflects only the *last* `render()` call, and
   * once a post-processing composer is in the loop that is a single fullscreen
   * triangle — reporting "1 draw call, 1 triangle" for a scene that drew
   * thousands. This bypasses the composer so the numbers describe the scene.
   *
   * The pixel readback is the other half: a screenshot of a blank canvas passes
   * silently, so counting distinct colours and lit pixels is how we tell
   * "the product is on screen" from "the canvas exists".
   */
  sampleFrame: () => FrameSample
}

declare global {
  interface Window {
    __aura?: AuraDebugHandle
  }
}

function readZone(zoneId: ZoneId): MaterialState | null {
  const zone = ZONES.find((candidate) => candidate.id === zoneId)
  const material = getMaterial(zoneId)
  if (!zone || !material) return null
  return {
    zone: zone.id,
    material: material.name,
    color: `#${material.color.getHexString()}`,
    roughness: Number(material.roughness.toFixed(3)),
    metalness: Number(material.metalness.toFixed(3)),
    envMapIntensity: Number(material.envMapIntensity.toFixed(3)),
    normalMap: Boolean(material.normalMap),
    roughnessMap: Boolean(material.roughnessMap),
    programVersion: material.version,
  }
}

/**
 * Exposes the live renderer on `window.__aura`.
 *
 * Kept in production builds on purpose: this is a graphics demo, and letting
 * anyone open the console and inspect the scene graph is part of the point.
 * It is also what the verification script asserts against — checking that
 * `renderer.info.render.calls > 0` is the only way to distinguish "the canvas
 * mounted" from "the canvas is a blank rectangle".
 */
export function attachDebugHandle(handle: {
  gl: WebGLRenderer
  scene: Scene
  camera: Camera
  invalidate: () => void
  getFrameloop: () => string
}): void {
  if (typeof window === 'undefined') return

  window.__aura = {
    ...handle,
    frameloop: () => handle.getFrameloop(),
    renderFrameCount: () => handle.gl.info.render.frame,
    materialState: (zone) => {
      const ids: ZoneId[] = zone ? [zone] : ZONES.map((candidate) => candidate.id)
      return ids.map(readZone).filter((state): state is MaterialState => state !== null)
    },
    renderCounts: () => ({ ...renderCounts }),
    resetRenderCounts,
    frameStats: () => ({
      drawCalls: handle.gl.info.render.calls,
      triangles: handle.gl.info.render.triangles,
      geometries: handle.gl.info.memory.geometries,
      textures: handle.gl.info.memory.textures,
      programs: handle.gl.info.programs?.length ?? 0,
    }),
    sampleFrame: () => {
      const { gl, scene, camera } = handle
      const previousTarget = gl.getRenderTarget()

      gl.setRenderTarget(null)
      gl.render(scene, camera)

      // readPixels lives on the raw context, not on WebGLRenderer.
      const context = gl.getContext()
      const width = gl.domElement.width
      const height = gl.domElement.height
      const pixels = new Uint8Array(width * height * 4)
      context.readPixels(0, 0, width, height, context.RGBA, context.UNSIGNED_BYTE, pixels)

      const buckets = new Set<number>()
      let lit = 0
      let minX = width
      let minY = height
      let maxX = -1
      let maxY = -1

      // FNV-1a over the pixel buffer. Comparing two hashes is how we prove a
      // colour change actually reached the screen, rather than only reaching
      // the material object.
      let hash = 0x811c9dc5
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i] ?? 0
        const g = pixels[i + 1] ?? 0
        const b = pixels[i + 2] ?? 0
        // 5 bits per channel is plenty to distinguish "a product is here" from
        // "this is one flat fill".
        buckets.add(((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3))
        hash = Math.imul(hash ^ r, 0x01000193)
        hash = Math.imul(hash ^ g, 0x01000193)
        hash = Math.imul(hash ^ b, 0x01000193)

        if (r + g + b > 90) {
          lit += 1
          const index = i / 4
          const x = index % width
          // WebGL's origin is bottom-left; flip so bounds read top-left.
          const y = height - 1 - Math.floor(index / width)
          if (x < minX) minX = x
          if (x > maxX) maxX = x
          if (y < minY) minY = y
          if (y > maxY) maxY = y
        }
      }

      const bounds: ScreenBounds =
        maxX < 0
          ? { minX: 0, minY: 0, maxX: 0, maxY: 0 }
          : {
              minX: Number((minX / width).toFixed(4)),
              minY: Number((minY / height).toFixed(4)),
              maxX: Number((maxX / width).toFixed(4)),
              maxY: Number((maxY / height).toFixed(4)),
            }

      const sample: FrameSample = {
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        distinctColors: buckets.size,
        litPixelRatio: Number((lit / (width * height)).toFixed(4)),
        bounds,
        pixelHash: (hash >>> 0).toString(16),
        width,
        height,
      }

      gl.setRenderTarget(previousTarget)
      // Restore the normal composed frame, since we just wrote a raw one.
      handle.invalidate()
      return sample
    },
  }
}
