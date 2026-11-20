import { PRODUCT } from '../../config/product.manifest'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { IconAuraMark, IconGauge, IconMoon, IconSun } from './icons'
import { IconButton } from './primitives'

export function TopBar() {
  const theme = useConfiguratorStore((state) => state.ui.theme)
  const setTheme = useConfiguratorStore((state) => state.setTheme)
  const showStats = useConfiguratorStore((state) => state.ui.showStats)
  const toggleStats = useConfiguratorStore((state) => state.toggleStats)

  const [brand, model] = PRODUCT.name.split(' ')

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-4 px-4 py-3.5 sm:px-6 sm:py-5">
      <div className="pointer-events-auto flex items-center gap-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-full border border-line bg-surface/80 text-ink backdrop-blur-xl">
          <IconAuraMark className="h-[17px] w-[17px]" />
        </span>
        <div className="flex items-baseline gap-2.5">
          <h1 className="font-display text-[15px] leading-none font-semibold tracking-[-0.02em] text-ink">
            {brand}
            {model ? <span className="ml-1 font-normal text-ink-muted">{model}</span> : null}
          </h1>
          <span className="hidden h-3 w-px bg-line-strong sm:inline-block" aria-hidden="true" />
          <span className="hidden font-mono text-[10px] tracking-[0.14em] text-ink-faint uppercase sm:inline">
            {PRODUCT.tagline}
          </span>
        </div>
      </div>

      <div className="pointer-events-auto flex items-center gap-1.5">
        <IconButton
          label={showStats ? 'Hide render telemetry' : 'Show render telemetry'}
          aria-pressed={showStats}
          onClick={toggleStats}
          className={[
            'hidden lg:grid',
            showStats ? 'border-accent/70 text-ink' : '',
          ].join(' ')}
        >
          <span className="relative grid place-items-center">
            <IconGauge />
            {showStats ? (
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-accent"
              />
            ) : null}
          </span>
        </IconButton>

        <IconButton
          label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          {theme === 'dark' ? <IconSun /> : <IconMoon />}
        </IconButton>
      </div>
    </header>
  )
}
