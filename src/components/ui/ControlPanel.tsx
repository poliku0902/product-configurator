import { ActionBar } from './ActionBar'
import { PanelContent } from './PanelContent'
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
      className={`${PANEL} absolute top-[74px] right-6 bottom-6 z-20 hidden w-[356px] flex-col overflow-hidden lg:flex`}
    >
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
        <PanelContent />
      </div>
      <div className="border-t border-line p-4">
        <ActionBar />
      </div>
    </aside>
  )
}
