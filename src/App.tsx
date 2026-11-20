import { lazy, Suspense, useState } from 'react'
import { BottomSheet } from './components/ui/BottomSheet'
import { ConfigSummary } from './components/ui/ConfigSummary'
import { ControlPanel } from './components/ui/ControlPanel'
import { LoadingOverlay } from './components/ui/LoadingOverlay'
import { StatsOverlay } from './components/ui/StatsOverlay'
import { Toast } from './components/ui/Toast'
import { TopBar } from './components/ui/TopBar'
import { ViewTabs } from './components/ui/ViewTabs'
import { WebGLFallback } from './components/ui/WebGLFallback'
import { useKeyboardShortcuts } from './lib/useKeyboardShortcuts'
import { detectWebGL } from './lib/webgl'
import { useConfiguratorStore } from './store/useConfiguratorStore'
import { useThemeSync, useUrlSync } from './store/useUrlSync'

/**
 * The canvas — and with it three.js, react-three-fiber and postprocessing — is
 * the largest thing in the app and none of it is needed to paint the shell. A
 * lazy boundary keeps roughly a megabyte of graphics code off the critical
 * path; the loading overlay covers the gap.
 */
const CanvasStage = lazy(() =>
  import('./components/canvas/CanvasStage').then((module) => ({ default: module.CanvasStage })),
)

export default function App() {
  const theme = useConfiguratorStore((state) => state.ui.theme)
  // Probed once, before the canvas mounts — a failed context is not recoverable
  // by re-rendering, so there is no point retrying on every render.
  const [webglSupported] = useState(detectWebGL)

  useUrlSync()
  useThemeSync(theme)
  useKeyboardShortcuts()

  if (!webglSupported) return <WebGLFallback />

  return (
    <div className="relative h-full w-full overflow-hidden bg-bg">
      <main aria-label="3D product preview" className="h-full w-full">
        <Suspense fallback={null}>
          <CanvasStage />
        </Suspense>
      </main>
      <LoadingOverlay />

      <TopBar />
      <ViewTabs />
      <ControlPanel />
      <BottomSheet />

      <StatsOverlay />
      <ConfigSummary />
      <Toast />
    </div>
  )
}
