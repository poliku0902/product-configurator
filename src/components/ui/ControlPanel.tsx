import { ActionBar } from './ActionBar'
import { PanelContent } from './PanelContent'
import { PriceSummary } from './PriceSummary'
import { PANEL } from './primitives'

/**
 * Desktop shell: a floating panel over a full-bleed canvas.
 *
 * The canvas sits behind this, never around it — react-three-fiber sets
 * `touch-action: none` on the canvas element, so anything nested inside it
 * would lose its own gestures.
 */
export function ControlPanel() {
  return (
    <aside
      aria-label="Product configurator"
      className={`${PANEL} absolute top-[72px] right-6 z-20 hidden max-h-[calc(100%-96px)] w-[348px] flex-col overflow-hidden lg:flex`}
    >
      <div className="aura-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
        <PanelContent />
      </div>
      <div className="space-y-3 border-t border-line bg-surface/65 px-5 pt-3.5 pb-4">
        <PriceSummary />
        <ActionBar />
      </div>
    </aside>
  )
}
