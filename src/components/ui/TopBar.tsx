import { PRODUCT } from '../../config/product.manifest'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { IconGauge, IconMoon, IconSun } from './icons'
import { IconButton } from './primitives'

export function TopBar() {
  const theme = useConfiguratorStore((state) => state.ui.theme)
  const setTheme = useConfiguratorStore((state) => state.setTheme)
  const showStats = useConfiguratorStore((state) => state.ui.showStats)
  const toggleStats = useConfiguratorStore((state) => state.toggleStats)

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-4 p-4 sm:p-6">
      <div className="pointer-events-auto">
        <p className="font-display text-[17px] leading-none font-medium text-ink">{PRODUCT.name}</p>
        <p className="mt-1 font-mono text-[10px] tracking-[0.14em] text-ink-faint uppercase">
          WebGL configurator
        </p>
      </div>

      <div className="pointer-events-auto flex items-center gap-1.5">
        <IconButton
          label={showStats ? 'Hide performance overlay' : 'Show performance overlay'}
          aria-pressed={showStats}
          onClick={toggleStats}
          className={showStats ? 'border-accent text-accent' : ''}
        >
          <IconGauge />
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
