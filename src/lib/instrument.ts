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
const ENABLED =
  typeof window !== 'undefined' &&
  (import.meta.env.DEV || window.localStorage.getItem('aura:instrument') === '1')

export const renderCounts: Record<string, number> = {}

export function countRender(name: string): void {
  if (!ENABLED) return
  renderCounts[name] = (renderCounts[name] ?? 0) + 1
}

export function resetRenderCounts(): void {
  for (const key of Object.keys(renderCounts)) delete renderCounts[key]
}
