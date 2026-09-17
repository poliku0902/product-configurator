import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import { temporal } from 'zundo'
import type { FinishId } from '../config/finishes'
import type { ViewId } from '../config/views'
import type { ZoneId } from '../config/product.manifest'
import {
  defaultConfig,
  DEFAULT_LIGHTING,
  type ConfigSnapshot,
  type LightingState,
  type ZoneSelection,
} from './types'

export type Quality = 'high' | 'low'
export type Theme = 'dark' | 'light'

export interface UiState {
  activeZone: ZoneId
  panelOpen: boolean
  /** Flipped by the performance monitor when frames start slipping. */
  quality: Quality
  theme: Theme
  showStats: boolean
}

export interface ConfiguratorState extends ConfigSnapshot {
  ui: UiState

  setZoneColor: (zone: ZoneId, color: string) => void
  setZoneFinish: (zone: ZoneId, finish: FinishId) => void
  setView: (view: ViewId) => void
  setLighting: (patch: Partial<LightingState>) => void

  setActiveZone: (zone: ZoneId) => void
  setPanelOpen: (open: boolean) => void
  setQuality: (quality: Quality) => void
  setTheme: (theme: Theme) => void
  toggleStats: () => void

  applySnapshot: (snapshot: ConfigSnapshot) => void
  reset: () => void
}

const initial = defaultConfig()

export const useConfiguratorStore = create<ConfiguratorState>()(
  subscribeWithSelector(
    temporal(
      (set) => ({
        zones: initial.zones,
        view: initial.view,
        lighting: initial.lighting,
        ui: {
          activeZone: 'shell',
          panelOpen: false,
          quality: 'high',
          theme: 'dark',
          showStats: false,
        },

        setZoneColor: (zone, color) =>
          set((state) => ({
            zones: { ...state.zones, [zone]: { ...state.zones[zone], color } },
          })),

        setZoneFinish: (zone, finish) =>
          set((state) => ({
            zones: { ...state.zones, [zone]: { ...state.zones[zone], finish } },
          })),

        setView: (view) => set({ view }),

        setLighting: (patch) => set((state) => ({ lighting: { ...state.lighting, ...patch } })),

        setActiveZone: (activeZone) => set((state) => ({ ui: { ...state.ui, activeZone } })),
        setPanelOpen: (panelOpen) => set((state) => ({ ui: { ...state.ui, panelOpen } })),
        setQuality: (quality) =>
          set((state) => (state.ui.quality === quality ? state : { ui: { ...state.ui, quality } })),
        setTheme: (theme) => set((state) => ({ ui: { ...state.ui, theme } })),
        toggleStats: () => set((state) => ({ ui: { ...state.ui, showStats: !state.ui.showStats } })),

        applySnapshot: (snapshot) =>
          set({
            zones: snapshot.zones,
            view: snapshot.view,
            lighting: snapshot.lighting,
          }),

        reset: () => set({ ...defaultConfig(), lighting: { ...DEFAULT_LIGHTING } }),
      }),
      {
        limit: 40,
        // UI state and quality flags must not land on the undo stack.
        partialize: (state) => ({
          zones: state.zones,
          view: state.view,
          lighting: state.lighting,
        }),
        // Without this, changing a tab would push an identical history entry.
        equality: (past, current) => JSON.stringify(past) === JSON.stringify(current),
      },
    ),
  ),
)

/* ------------------------------------------------------------------ *
 * Selectors — kept here so components subscribe to the narrowest slice
 * they can. A colour drag fires ~60 updates/second; anything wider would
 * re-render the whole panel on every one of them.
 * ------------------------------------------------------------------ */
export const selectZones = (s: ConfiguratorState) => s.zones
export const selectZone = (zone: ZoneId) => (s: ConfiguratorState): ZoneSelection => s.zones[zone]
export const selectView = (s: ConfiguratorState) => s.view
export const selectLighting = (s: ConfiguratorState) => s.lighting
export const selectUi = (s: ConfiguratorState) => s.ui
export const selectActiveZone = (s: ConfiguratorState) => s.ui.activeZone
export const selectTheme = (s: ConfiguratorState) => s.ui.theme
export const selectQuality = (s: ConfiguratorState) => s.ui.quality

/** Imperative access for code that lives outside React (the material registry). */
export const configuratorStore = useConfiguratorStore
