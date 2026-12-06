/**
 * Render instrumentation, used to prove the architecture's central claim:
 * that changing a swatch mutates a material and does *not* re-render the React
 * tree around it.
 *
 * Off unless explicitly enabled, so production pays nothing. Enable it from the
 * console or from a test harness:
 *
 *   localStorage.setItem('aura:instrument', '1')
 */
function isInstrumentationEnabled(): boolean {
  if (typeof window === 'undefined') return false
  if (import.meta.env.DEV) return true
  try {
    return window.localStorage.getItem('aura:instrument') === '1'
  } catch {
    return false
  }
}

const ENABLED = isInstrumentationEnabled()

export const renderCounts: Record<string, number> = {}

export function countRender(name: string): void {
  if (!ENABLED) return
  renderCounts[name] = (renderCounts[name] ?? 0) + 1
}

export function resetRenderCounts(): void {
  for (const key of Object.keys(renderCounts)) delete renderCounts[key]
}
