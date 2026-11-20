import { useEffect, useMemo, useRef, useState } from 'react'
import { ZONES, type ZoneId } from '../../config/product.manifest'
import { colorLabel } from '../../config/palette'
import { viewById } from '../../config/views'
import { finishLabel, formatPrice, priceFor } from '../../lib/pricing'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { IconSpecs } from './icons'

/**
 * The accessibility seam for a canvas app.
 *
 * A screen reader gets nothing from a WebGL viewport, so this provides two
 * things: a polite live region that announces what just changed, and a plain
 * text specification sheet of the current build.
 */
export function ConfigSummary() {
  const zones = useConfiguratorStore((state) => state.zones)
  const view = useConfiguratorStore((state) => state.view)
  const [announcement, setAnnouncement] = useState('')
  const [open, setOpen] = useState(false)
  const previous = useRef<Record<ZoneId, string> | null>(null)

  const perZone = useMemo(() => {
    const result = {} as Record<ZoneId, string>
    for (const zone of ZONES) {
      const selection = zones[zone.id]
      result[zone.id] = `${colorLabel(selection.color)}, ${finishLabel(selection.finish)} finish`
    }
    return result
  }, [zones])

  useEffect(() => {
    const last = previous.current
    previous.current = perZone
    if (!last) return

    for (const zone of ZONES) {
      if (last[zone.id] !== perZone[zone.id]) {
        setAnnouncement(`${zone.label} set to ${perZone[zone.id]}.`)
        return
      }
    }
  }, [perZone])

  const description = useMemo(
    () =>
      `${viewById(view).label} view. ` +
      ZONES.map((zone) => `${zone.label}: ${perZone[zone.id]}`).join('. ') +
      `. Configured price ${formatPrice(priceFor(zones))}.`,
    [view, perZone, zones],
  )

  return (
    <>
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </p>

      <div className="absolute bottom-6 left-6 z-20 hidden lg:block">
        {open ? (
          <div
            id="config-spec-sheet"
            role="region"
            aria-label="Current configuration summary"
            className="mb-2.5 w-[296px] rounded-[16px] border border-line bg-surface/94 p-4 [box-shadow:var(--shadow-panel)] backdrop-blur-2xl"
          >
            <div className="flex items-baseline justify-between gap-2 border-b border-line pb-2.5">
              <span className="font-mono text-[10px] font-medium tracking-[0.14em] text-ink-faint uppercase">
                Build specification
              </span>
              <span className="font-mono text-[10.5px] text-ink-muted">
                {viewById(view).label} view
              </span>
            </div>

            <p className="sr-only">{description}</p>

            <dl className="mt-3 space-y-2">
              {ZONES.map((zone) => {
                const selection = zones[zone.id]
                return (
                  <div
                    key={zone.id}
                    className="flex items-center justify-between gap-3 text-[11.5px]"
                  >
                    <dt className="text-ink-muted">{zone.label}</dt>
                    <dd className="flex items-center gap-1.5 text-right text-ink">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-line-strong/60"
                        style={{ backgroundColor: selection.color }}
                      />
                      <span>{colorLabel(selection.color)}</span>
                      {zone.kind === 'color+finish' ? (
                        <span className="text-ink-faint">· {finishLabel(selection.finish)}</span>
                      ) : null}
                    </dd>
                  </div>
                )
              })}
            </dl>

            <div className="mt-3.5 flex items-center justify-between border-t border-line pt-2.5 font-mono text-[10px] text-ink-faint">
              <span>1–5 Views</span>
              <span>R Reset</span>
              <span>⌘Z Undo</span>
            </div>
          </div>
        ) : null}

        <button
          type="button"
          aria-expanded={open}
          aria-controls="config-spec-sheet"
          onClick={() => setOpen((current) => !current)}
          className={[
            'flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-[12px] font-medium backdrop-blur-2xl transition-all duration-150',
            open
              ? 'border-ink bg-ink text-bg'
              : 'border-line bg-surface/80 text-ink-muted hover:border-line-strong hover:text-ink',
          ].join(' ')}
        >
          <IconSpecs className="h-3.5 w-3.5" />
          <span>Specs</span>
        </button>
      </div>
    </>
  )
}
