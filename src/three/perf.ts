import type { Quality } from '../store/useConfiguratorStore'

/**
 * Live performance numbers, written from inside the render loop and read by the
 * debug overlay.
 *
 * Deliberately a plain mutable module object rather than store state: it
 * changes every frame, and putting it in React would re-render the tree 60
 * times a second to display a number.
 */
export interface PerfSnapshot {
  /** 75th-percentile frame time over the last sample window, in ms. */
  p75FrameMs: number
  /** Frames sampled in the last window. */
  sampleCount: number
  drawCalls: number
  triangles: number
  geometries: number
  textures: number
  programs: number
  quality: Quality
}

export const perfSnapshot: PerfSnapshot = {
  p75FrameMs: 0,
  sampleCount: 0,
  drawCalls: 0,
  triangles: 0,
  geometries: 0,
  textures: 0,
  programs: 0,
  quality: 'high',
}
