import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { ZONES } from '../../config/product.manifest'
import { formatPrice, priceFor } from '../../lib/pricing'
import { useAnimatedNumber } from '../../lib/useAnimatedNumber'
import { useConfiguratorStore } from '../../store/useConfiguratorStore'
import { ActionBar } from './ActionBar'
import { IconChevron } from './icons'
import { PanelContent } from './PanelContent'
import { PANEL } from './primitives'

type Snap = 'peek' | 'half' | 'full'

const SNAPS: readonly Snap[] = ['peek', 'half', 'full']

const SNAP_HEIGHT: Record<Snap, string> = {
  peek: '124px',
  half: '56vh',
  full: '86vh',
}

const SNAP_LABEL: Record<Snap, string> = {
  peek: 'Expand customisation panel',
  half: 'Expand panel to full height',
  full: 'Collapse panel',
}

/**
 * Mobile & tablet shell: a bottom sheet with three snap points.
 *
 * Deliberately a *sibling* of the canvas rather than a child. R3F sets
 * `touch-action: none` on the canvas, so a sheet nested inside it would never
 * receive the drag — and this does not reproduce in DevTools device emulation,
 * only on a real device.
 */
export function BottomSheet() {
  const [snap, setSnap] = useState<Snap>('peek')
  const [drag, setDrag] = useState(0)

  const zones = useConfiguratorStore((state) => state.zones)
  const total = priceFor(zones)
  const animated = useAnimatedNumber(total)

  const sheetRef = useRef<HTMLDivElement>(null)
  const dragStartY = useRef<number | null>(null)
  const dragStartHeight = useRef(0)
  const dragMoved = useRef(false)

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    dragStartY.current = event.clientY
    dragStartHeight.current = sheetRef.current?.getBoundingClientRect().height ?? 0
    dragMoved.current = false
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragStartY.current === null) return
    const raw = event.clientY - dragStartY.current
    if (Math.abs(raw) > 5) dragMoved.current = true
    setDrag(Math.max(-window.innerHeight * 0.5, Math.min(window.innerHeight * 0.6, raw)))
  }

  const onPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragStartY.current === null) return
    if (dragMoved.current) {
      const releasedHeight = dragStartHeight.current - drag
      const viewport = window.innerHeight

      const targets: [Snap, number][] = [
        ['peek', 124],
        ['half', viewport * 0.56],
        ['full', viewport * 0.86],
      ]

      let best: Snap = 'half'
      let bestDistance = Number.POSITIVE_INFINITY
      for (const [candidate, height] of targets) {
        const distance = Math.abs(height - releasedHeight)
        if (distance < bestDistance) {
          bestDistance = distance
          best = candidate
        }
      }
      setSnap(best)
    }

    setDrag(0)
    dragStartY.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const cycleSnap = () => {
    if (dragMoved.current) {
      dragMoved.current = false
      return
    }
    setSnap((current) => SNAPS[(SNAPS.indexOf(current) + 1) % SNAPS.length] ?? 'peek')
  }

  const expanded = snap !== 'peek'

  return (
    <section
      ref={sheetRef}
      aria-label="Product configurator"
      style={{ height: SNAP_HEIGHT[snap], transform: `translateY(${drag}px)` }}
      className={`${PANEL} absolute inset-x-3 bottom-3 z-20 mx-auto flex max-w-[540px] flex-col overflow-hidden lg:hidden ${
        drag === 0 ? 'transition-[height] duration-300 ease-out' : ''
      }`}
    >
      <button
        type="button"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={cycleSnap}
        aria-label={SNAP_LABEL[snap]}
        className="grid w-full shrink-0 cursor-grab touch-none place-items-center pt-2.5 pb-1.5 active:cursor-grabbing"
      >
        <span className="h-1 w-9 rounded-full bg-line-strong" aria-hidden="true" />
      </button>

      <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex -space-x-1" aria-hidden="true">
            {ZONES.map((zone) => (
              <span
                key={zone.id}
                className="h-4 w-4 rounded-full border-2 border-surface"
                style={{ backgroundColor: zones[zone.id].color }}
              />
            ))}
          </div>
          <span
            className="font-mono text-[14px] leading-none font-medium text-ink tabular-nums"
            aria-live="polite"
          >
            {formatPrice(Math.round(animated))}
          </span>
        </div>

        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setSnap(expanded ? 'peek' : 'half')}
          className="flex cursor-pointer items-center gap-1 rounded-full border border-line bg-surface-2/80 px-3 py-1 text-[11.5px] font-medium text-ink transition-colors hover:border-line-strong"
        >
          <span>{expanded ? 'Collapse' : 'Customise'}</span>
          <IconChevron
            className={[
              'h-3 w-3 text-ink-muted transition-transform duration-200',
              expanded ? '' : 'rotate-180',
            ].join(' ')}
          />
        </button>
      </div>

      {expanded ? (
        <div className="aura-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-line px-4 pt-3.5 pb-4">
          <PanelContent />
        </div>
      ) : null}

      <div className="mt-auto shrink-0 border-t border-line bg-surface/75 px-4 py-2.5">
        <ActionBar />
      </div>
    </section>
  )
}
