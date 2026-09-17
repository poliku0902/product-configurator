import { useEffect } from 'react'
import { useConfiguratorStore } from '../store/useConfiguratorStore'
import { VIEW_IDS_ORDERED } from '../store/types'

function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  if (!element) return false
  const tag = element.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || element.isContentEditable
}

/**
 * Number keys pick a camera view, R resets, Cmd/Ctrl+Z undoes.
 *
 * Note there are no arrow-key shortcuts: the lighting sliders and the dial's
 * range inputs need arrow keys for keyboard interaction, and a global handler
 * would steal them.
 */
export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return

      const modifier = event.metaKey || event.ctrlKey

      if (modifier && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        const temporal = useConfiguratorStore.temporal.getState()
        if (event.shiftKey) temporal.redo()
        else temporal.undo()
        return
      }

      if (modifier || event.altKey) return

      if (event.key === 'r' || event.key === 'R') {
        useConfiguratorStore.getState().reset()
        return
      }

      const index = Number(event.key)
      if (Number.isInteger(index) && index >= 1 && index <= VIEW_IDS_ORDERED.length) {
        const target = VIEW_IDS_ORDERED[index - 1]
        if (target) useConfiguratorStore.getState().setView(target)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
