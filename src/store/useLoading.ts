import { create } from 'zustand'

export type LoadPhase = 'engine' | 'asset' | 'ready'

interface LoadingState {
  phase: LoadPhase
  progress: number
  setPhase: (phase: LoadPhase) => void
  setProgress: (progress: number) => void
}

/**
 * Loading state, deliberately independent of three.js.
 *
 * The overlay renders before the graphics chunk has even been fetched, so it
 * cannot import drei's `useProgress` — doing so would pull three back into the
 * eager bundle and undo the code split. The canvas reports in instead.
 */
export const useLoading = create<LoadingState>()((set) => ({
  phase: 'engine',
  progress: 0,
  setPhase: (phase) => set((state) => (state.phase === phase ? state : { phase })),
  setProgress: (progress) => set({ progress }),
}))
