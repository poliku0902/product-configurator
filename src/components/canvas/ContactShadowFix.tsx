
import { useFrame, useThree } from '@react-three/fiber'

/**
 * Keeps drei's <ContactShadows> working when it's combined with post-processing.
 *
 * postprocessing's EffectComposer sets `gl.autoClear = false`, because it
 * manages clearing itself. drei's ContactShadows builds its depth map by
 * rendering the scene into its own render target and relies on the renderer
 * clearing that target first. With autoClear off, the target inherits whatever
 * was in it before, so the shadow plane ends up opaque across its *entire*
 * area rather than only where the product touches the ground.
 *
 * On screen that reads as a faint rectangle drifting over the background with
 * its far edge showing as a horizon line — subtle on a dark theme, obvious on a
 * light one, and easy to misdiagnose as a lighting or vignette problem. It only
 * appears when a composer is present, which is what makes it confusing.
 *
 * Priority -1 puts this ahead of ContactShadows' own useFrame (0) and the
 * composer's (1). The flag is re-asserted every frame rather than set once,
 * because the composer owns it and will have cleared it again by the next one.
 *
 * ContactShadows is deliberately left re-rendering each frame rather than
 * pinned with `frames={1}`: with a single render it can fire before this flag
 * is first set, and the artefact then persists for the life of the page.
 */
export function ContactShadowFix() {
  const gl = useThree((state) => state.gl)

  useFrame(() => {
    if (!gl.autoClear) gl.autoClear = true
  }, -1)

  return null
}
