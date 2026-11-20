import { VIEWS } from '../../config/views'
import { countRender } from '../../lib/instrument'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'

/**
 * Camera view presets.
 *
 * Sits cleanly at bottom-centre of the 3D stage on desktop (freeing the upper
 * gallery space), and top-centre on mobile/tablet where the bottom sheet lives.
 */
export function ViewTabs() {
  countRender('ViewTabs')
  const view = useConfiguratorStore((state) => state.view)
  const setView = useConfiguratorStore((state) => state.setView)

  return (
    <nav
      aria-label="Camera presets"
      className="pointer-events-none absolute inset-x-0 top-[62px] z-20 flex justify-center px-4 sm:top-[68px] lg:top-auto lg:bottom-6 lg:pr-[380px]"
    >
      <div
        role="radiogroup"
        aria-label="Camera view"
        className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-line bg-surface/85 p-1 [box-shadow:var(--shadow-pill)] backdrop-blur-2xl supports-[backdrop-filter]:bg-surface/75"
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
                'group flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium whitespace-nowrap transition-all duration-150',
                active
                  ? 'bg-ink text-bg shadow-xs'
                  : 'text-ink-muted hover:bg-surface-2/70 hover:text-ink',
              ].join(' ')}
            >
              <span>{candidate.label}</span>
              <span
                aria-hidden="true"
                className={[
                  'hidden font-mono text-[9.5px] tabular-nums transition-opacity sm:inline',
                  active ? 'opacity-55' : 'opacity-40 group-hover:opacity-70',
                ].join(' ')}
              >
                {index + 1}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
