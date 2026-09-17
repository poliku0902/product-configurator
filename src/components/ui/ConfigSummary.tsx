import { useEffect, useMemo, useRef, useState } from 'react'
import { ZONES, type ZoneId } from '../../config/product.manifest'
import { colorLabel } from '../../config/palette'
import { viewById } from '../../config/views'
import { finishLabel, formatPrice, priceFor } from '../../lib/pricing'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'

/**
 * The accessibility seam for a canvas app.
 *
 * A screen reader gets nothing from a WebGL viewport, so this provides two
 * things: a polite live region that announces what just changed, and a plain
 * text description of the current build. The description doubles as the
 * share-link preview text and as crawlable content.
 */
export function ConfigSummary() {
  const zones = useConfiguratorStore((state) => state.zones)
  const view = useConfiguratorStore((state) => state.view)
  const [announcement, setAnnouncement] = useState('')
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

      <details className="absolute bottom-4 left-4 z-10 hidden max-w-[380px] text-[12px] text-ink-muted lg:block">
        <summary className="cursor-pointer rounded-full border border-line bg-surface/80 px-3 py-1.5 backdrop-blur-xl">
          Describe this configuration
        </summary>
        <p className="mt-2 rounded-xl border border-line bg-surface/90 p-3 leading-relaxed backdrop-blur-xl">
          {description}
        </p>
      </details>
    </>
  )
}
