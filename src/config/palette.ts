export interface Swatch {
  id: string
  label: string
  hex: string
}

/**
 * One curated palette shared by every zone. A single palette reads as a
 * deliberate product range; per-zone palettes read as an accident.
 */
export const PALETTE: readonly Swatch[] = [
  { id: 'midnight', label: 'Midnight', hex: '#1b2430' },
  { id: 'graphite', label: 'Graphite', hex: '#2e3135' },
  { id: 'steel', label: 'Steel', hex: '#8e9297' },
  { id: 'bone', label: 'Bone', hex: '#d9d2c5' },
  { id: 'ivory', label: 'Ivory', hex: '#efe9dd' },
  { id: 'sand', label: 'Sand', hex: '#c8a87c' },
  { id: 'cognac', label: 'Cognac', hex: '#8b5a2b' },
  { id: 'oxblood', label: 'Oxblood', hex: '#6e2b2b' },
  { id: 'sage', label: 'Sage', hex: '#7a8b6f' },
  { id: 'citrus', label: 'Citrus', hex: '#ff7a00' },
]

const byHex = new Map(PALETTE.map((s) => [s.hex.toLowerCase(), s]))

export function swatchFor(hex: string): Swatch | undefined {
  return byHex.get(hex.toLowerCase())
}

/** Falls back to the hex itself so a custom colour still announces sensibly. */
export function colorLabel(hex: string): string {
  return swatchFor(hex)?.label ?? hex.toUpperCase()
}
