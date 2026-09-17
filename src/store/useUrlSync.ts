import { useEffect } from 'react'
import { shallow } from 'zustand/shallow'
import { persistTheme } from './bootstrap'
import { useConfiguratorStore } from './useConfiguratorStore'
import { serializeConfig, writeStoredConfig } from './urlState'

const WRITE_DEBOUNCE_MS = 320

/**
 * Mirrors the config into the URL and localStorage.
 *
 * `history.replaceState`, never `pushState`: a configurator that pushes an
 * entry per colour tweak floods the back button and traps the user on the page.
 */
export function useUrlSync(): void {
  useEffect(() => {
    let timer: number | undefined

    const unsubscribe = useConfiguratorStore.subscribe(
      (state) => ({ zones: state.zones, view: state.view, lighting: state.lighting }),
      (snapshot) => {
        window.clearTimeout(timer)
        timer = window.setTimeout(() => {
          const query = serializeConfig(snapshot)
          window.history.replaceState(null, '', `?${query}${window.location.hash}`)
          writeStoredConfig(snapshot)
        }, WRITE_DEBOUNCE_MS)
      },
      { equalityFn: shallow },
    )

    return () => {
      window.clearTimeout(timer)
      unsubscribe()
    }
  }, [])
}

/** Keeps the document class and localStorage in step with the theme. */
export function useThemeSync(theme: 'dark' | 'light'): void {
  useEffect(() => {
    document.documentElement.classList.toggle('theme-light', theme === 'light')
    document.documentElement.style.colorScheme = theme
    persistTheme(theme)
  }, [theme])
}
