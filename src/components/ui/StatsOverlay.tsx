import { useEffect, useState } from 'react'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { perfSnapshot, type PerfSnapshot } from '../../three/perf'

interface Row {
  label: string
  value: string
}

function buildRows(snapshot: PerfSnapshot): Row[] {
  const fps = snapshot.p75FrameMs > 0 ? Math.round(1000 / snapshot.p75FrameMs) : 0
  return [
    { label: 'p75 frame', value: `${snapshot.p75FrameMs.toFixed(1)} ms` },
    { label: 'p75 fps', value: fps > 0 ? `${fps}` : '—' },
    { label: 'draw calls', value: `${snapshot.drawCalls}` },
    { label: 'triangles', value: snapshot.triangles.toLocaleString() },
    { label: 'geometries', value: `${snapshot.geometries}` },
    { label: 'textures', value: `${snapshot.textures}` },
    { label: 'programs', value: `${snapshot.programs}` },
    { label: 'quality', value: snapshot.quality },
  ]
}

/**
 * Performance overlay.
 *
 * Reads the same numbers the adaptive-quality controller acts on, so what you
 * see here is what drove the decision — not a separately-sampled figure that
 * might disagree with it.
 *
 * Polled on an interval rather than pushed from the render loop: this is a
 * readout, and it has no business re-rendering anything 60 times a second.
 */
export function StatsOverlay() {
  const showStats = useConfiguratorStore((state) => state.ui.showStats)
  const [rows, setRows] = useState<Row[]>([])

  useEffect(() => {
    if (!showStats) return
    const update = () => setRows(buildRows(perfSnapshot))
    update()
    const timer = window.setInterval(update, 400)
    return () => window.clearInterval(timer)
  }, [showStats])

  if (!showStats) return null

  return (
    <aside
      aria-label="Render telemetry"
      className="pointer-events-none absolute top-[76px] left-6 z-20 hidden w-[204px] rounded-[16px] border border-line bg-surface/88 p-3.5 [box-shadow:var(--shadow-panel)] backdrop-blur-2xl lg:block"
    >
      <div className="mb-2.5 flex items-center justify-between">
        <p className="font-mono text-[10px] font-medium tracking-[0.14em] text-ink-faint uppercase">
          Telemetry
        </p>
        <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
      </div>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
        {rows.map((row) => (
          <div key={row.label} className="contents">
            <dt className="font-mono text-[10.5px] text-ink-faint">{row.label}</dt>
            <dd className="text-right font-mono text-[10.5px] text-ink tabular-nums">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2.5 border-t border-line pt-2 text-[10px] leading-snug text-ink-faint">
        Demand loop — sampled only while frames render.
      </p>
    </aside>
  )
}
