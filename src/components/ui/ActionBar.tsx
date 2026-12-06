import { useStore } from 'zustand'
import { serializeConfig } from '../../store/urlState'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { useToast } from '../../store/useToast'
import { IconRedo, IconReset, IconShare, IconUndo } from './icons'
import { IconButton } from './primitives'

/**
 * Reset, share, undo, redo.
 *
 * Undo comes free from zundo's temporal middleware — the config slice is small
 * and serialisable, which is the whole reason it can.
 */
export function ActionBar() {
  const reset = useConfiguratorStore((state) => state.reset)
  const showToast = useToast((state) => state.show)

  const canUndo = useStore(useConfiguratorStore.temporal, (state) => state.pastStates.length > 0)
  const canRedo = useStore(useConfiguratorStore.temporal, (state) => state.futureStates.length > 0)

  const share = async () => {
    const { zones, view, lighting } = useConfiguratorStore.getState()
    const query = serializeConfig({ zones, view, lighting })
    const relative = `?${query}${window.location.hash}`
    const url = `${window.location.origin}${window.location.pathname}${relative}`
    window.history.replaceState(null, '', relative)
    try {
      await navigator.clipboard.writeText(url)
      showToast('Configuration link copied')
    } catch {
      // Clipboard needs a secure context and permission; fall back to selecting it.
      window.prompt('Copy this configuration link:', url)
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <IconButton
        label="Undo"
        disabled={!canUndo}
        onClick={() => useConfiguratorStore.temporal.getState().undo()}
      >
        <IconUndo />
      </IconButton>
      <IconButton
        label="Redo"
        disabled={!canRedo}
        onClick={() => useConfiguratorStore.temporal.getState().redo()}
      >
        <IconRedo />
      </IconButton>
      <IconButton label="Reset configuration" onClick={reset}>
        <IconReset />
      </IconButton>

      <button
        type="button"
        onClick={share}
        className="ml-auto flex cursor-pointer items-center gap-2 rounded-full bg-ink px-4 py-2 text-[12px] font-medium text-bg transition-all duration-150 hover:opacity-90 active:scale-[0.98]"
      >
        <IconShare className="h-3.5 w-3.5" />
        <span>Share build</span>
      </button>
    </div>
  )
}
