import { useConfiguratorStore } from './useConfiguratorStore'
import { parseConfig, readStoredConfig } from './urlState'

const THEME_KEY = 'aura-one:theme:v1'

/**
 * Resolve the boot configuration *before* React renders.
 *
 * This has to run synchronously at module scope rather than in an effect.
 * React runs child effects before parent effects, so an effect in <App> would
 * fire *after* ProductModel's effect — meaning the materials would be built
 * from defaults, then repainted. Doing it here means the first frame is already
 * correct: no flash of default colours on a shared link.
 */
export function bootstrapConfig(): void {
  const fromUrl = parseConfig(window.location.search)
  const config = fromUrl.matched ? fromUrl.config : (readStoredConfig() ?? fromUrl.config)

  useConfiguratorStore.getState().applySnapshot(config)
  // The boot state is the baseline — undoing back past it would be surprising.
  useConfiguratorStore.temporal.getState().clear()

  let theme: 'dark' | 'light' | null = null
  try {
    const stored = localStorage.getItem(THEME_KEY)
    if (stored === 'dark' || stored === 'light') theme = stored
  } catch {
    /* private mode */
  }
  if (!theme) {
    theme = window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  }
  useConfiguratorStore.getState().setTheme(theme)
}

export function persistTheme(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    /* private mode */
  }
}
