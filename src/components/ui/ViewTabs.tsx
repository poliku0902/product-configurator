import { VIEWS } from '../../config/views'
import { countRender } from '../../lib/instrument'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'

/**
 * Camera view presets.
 *
 * Sits top-centre on every breakpoint — on desktop the right side is occupied
 * by the control panel, and on mobile the bottom by the sheet.
 */
export function ViewTabs() {
  countRender('ViewTabs')
  const view = useConfiguratorStore((state) => state.view)
  const setView = useConfiguratorStore((state) => state.setView)

  return (
    // Centred within the space *left of* the control panel once the panel
    // appears at lg. Centring across the full width would slide the tabs under
    // the panel at 1024px and make the right-hand chips unclickable.
    <div className="pointer-events-none absolute inset-x-0 top-[68px] z-20 flex justify-center px-4 sm:top-[76px] lg:pr-[392px]">
      <div
        role="radiogroup"
        aria-label="Camera view"
        className="pointer-events-auto flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface/80 p-1 backdrop-blur-xl"
      >
        {VIEWS.map((candidate, index) => {
          const active = candidate.id === view
          return (
            <button
              key={candidate.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setView(candidate.id)}
              className={[
                'shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-medium whitespace-nowrap transition-colors',
                active ? 'bg-accent text-on-accent' : 'text-ink-muted hover:text-ink',
              ].join(' ')}
            >
              {candidate.label}
              {/* The number is the keyboard shortcut hint — pointless on a
                  touch device, and at 390px it's the difference between the
                  strip fitting and overflowing. */}
              <span className="ml-1.5 hidden font-mono text-[9px] opacity-50 sm:inline">
                {index + 1}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
