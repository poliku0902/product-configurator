import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { ActionBar } from './ActionBar'
import { PanelContent } from './PanelContent'
import { PANEL } from './primitives'

type Snap = 'peek' | 'half' | 'full'

const SNAPS: readonly Snap[] = ['peek', 'half', 'full']

const SNAP_HEIGHT: Record<Snap, string> = {
  peek: '104px',
  half: '46vh',
  full: '88vh',
}

const SNAP_LABEL: Record<Snap, string> = {
  peek: 'Collapse panel',
  half: 'Expand panel to half height',
  full: 'Expand panel to full height',
}

/**
 * Mobile shell: a bottom sheet with three snap points.
 *
 * Deliberately a *sibling* of the canvas rather than a child. R3F sets
 * `touch-action: none` on the canvas, so a sheet nested inside it would never
 * receive the drag — and this does not reproduce in DevTools device emulation,
 * only on a real device.
 */
export function BottomSheet() {
  const [snap, setSnap] = useState<Snap>('peek')
  const [drag, setDrag] = useState(0)

  const sheetRef = useRef<HTMLDivElement>(null)
  const dragStartY = useRef<number | null>(null)
  const dragStartHeight = useRef(0)

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    dragStartY.current = event.clientY
    dragStartHeight.current = sheetRef.current?.getBoundingClientRect().height ?? 0
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragStartY.current === null) return
    // Clamped so the sheet cannot be dragged off the top of the screen.
    const raw = event.clientY - dragStartY.current
    setDrag(Math.max(-window.innerHeight * 0.5, Math.min(window.innerHeight * 0.6, raw)))
  }

  const onPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragStartY.current === null) return
    const releasedHeight = dragStartHeight.current - drag
    const viewport = window.innerHeight

    const targets: [Snap, number][] = [
      ['peek', 104],
      ['half', viewport * 0.46],
      ['full', viewport * 0.88],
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
    setDrag(0)
    dragStartY.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const cycleSnap = () => {
    setSnap((current) => SNAPS[(SNAPS.indexOf(current) + 1) % SNAPS.length] ?? 'peek')
  }

  return (
    <div
      ref={sheetRef}
      style={{ height: SNAP_HEIGHT[snap], transform: `translateY(${drag}px)` }}
      className={`${PANEL} absolute inset-x-3 bottom-3 z-20 flex flex-col overflow-hidden lg:hidden ${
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
        <span className="h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />
      </button>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-4">
        <PanelContent />
      </div>

      <div className="border-t border-line p-3">
        <ActionBar />
      </div>
    </div>
  )
}
