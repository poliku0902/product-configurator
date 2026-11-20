import { FINISHES, type FinishId } from '../config/finishes'
import { PRODUCT, ZONES, type ZoneId } from '../config/product.manifest'
import type { ZoneSelection } from '../store/types'

/** Fictional upcharges — the demo prices itself, it doesn't sell anything. */
const FINISH_UPCHARGE: Record<FinishId, number> = {
  matte: 0,
  leather: 1200,
  brushed: 900,
  fabric: 600,
}

export function priceFor(zones: Record<ZoneId, ZoneSelection>): number {
  let total = PRODUCT.basePrice
  for (const zone of ZONES) {
    total += FINISH_UPCHARGE[zones[zone.id].finish]
  }
  return total
}

export function formatPrice(value: number): string {
  return `${PRODUCT.currency}${new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 }).format(value)}`
}

export function finishLabel(finish: FinishId): string {
  return FINISHES[finish].label
}

export function finishUpcharge(finish: FinishId): number {
  return FINISH_UPCHARGE[finish]
}
