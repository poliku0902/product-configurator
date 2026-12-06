import { PRODUCT } from '../../config/product.manifest'

/**
 * Shown when the browser cannot create a WebGL context.
 *
 * A configurator that renders nothing and logs an error is a dead end for the
 * person looking at it. This says what happened and what to try instead.
 */
export function WebGLFallback() {
  return (
    <div className="grid h-full w-full place-items-center bg-bg p-6">
      <div className="max-w-[440px] rounded-[20px] border border-line bg-surface p-6">
        <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-ink-faint uppercase">
          WebGL unavailable
        </p>
        <h1 className="mt-2 font-display text-[20px] leading-tight font-semibold tracking-[-0.02em] text-ink">
          This configurator needs WebGL
        </h1>
        <p className="mt-2.5 text-[13px] leading-relaxed text-ink-muted">
          {PRODUCT.name} renders its product in real time on the GPU, so it cannot run without a
          WebGL context. That usually means hardware acceleration is disabled, the browser is out of
          date, or the graphics driver is blocklisted.
        </p>
        <ul className="mt-4 space-y-1.5 text-[12.5px] text-ink-muted">
          <li>· Enable hardware acceleration in your browser settings</li>
          <li>· Try a current version of Chrome, Edge, Firefox or Safari</li>
          <li>
            · Check <span className="font-mono text-[11.5px] text-ink">chrome://gpu</span> for a
            blocklisted driver
          </li>
        </ul>
        <p className="mt-4 border-t border-line pt-4 text-[11.5px] text-ink-faint">
          Reload the page once WebGL is enabled to launch the interactive 3D studio.
        </p>
      </div>
    </div>
  )
}
