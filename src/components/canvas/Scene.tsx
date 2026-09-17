import { ContactShadows } from '@react-three/drei'
import { AdaptiveQuality } from './AdaptiveQuality'
import { CameraRig } from './CameraRig'
import { ContactShadowFix } from './ContactShadowFix'
import { EffectStack } from './EffectStack'
import { KeyLightRig } from './KeyLightRig'
import { ProductModel } from './ProductModel'
import { StudioEnvironment } from './StudioEnvironment'
import { ZoneInspector } from './ZoneInspector'

/**
 * The render layer. Everything below this line owns GPU objects; nothing above
 * it knows they exist.
 */
export function Scene() {
  return (
    <>
      <StudioEnvironment />
      <KeyLightRig />

      <ZoneInspector>
        <ProductModel />
      </ZoneInspector>

      {/* Contact shadows are the highest polish-per-byte trick here: cheap, no
          shadow-map cost, and they stop the product reading as a floating
          object in a void.

          `frames={1}` because a contact shadow depends on geometry, not
          materials — recolouring the product must not rebuild it. The clear
          flag it depends on is handled by <ContactShadowFix>.

          `far` is the depth range above the plane that contributes; at the
          default 10 the whole product casts into it and the shadow loses all
          contact tightness. */}
      <ContactShadowFix />
      <ContactShadows
        position={[0, -0.785, 0]}
        opacity={0.72}
        scale={5}
        blur={2.2}
        far={0.55}
        resolution={512}
        color="#000000"
      />

      <CameraRig />
      <EffectStack />
      <AdaptiveQuality />
    </>
  )
}
