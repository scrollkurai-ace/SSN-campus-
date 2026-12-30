import type { PropItem } from '../../kit'
import { PARKING } from './data'

export const BAY = 3.0
export const BAYS = 8
export const PARKING_ROWS: { z: number; face: number }[] = [
  { z: PARKING.z0 + 18, face: 0 },
  { z: PARKING.z0 + 36, face: Math.PI },
  { z: PARKING.z0 + 54, face: 0 },
]
export const bayX = (i: number) => PARKING.x0 + 8 + i * BAY

/** Parked cars inside the real OSM east parking lot near the OMR Main Gate. */
export function cars(): PropItem[] {
  const palette = ['#e6e4de', '#0b3d91', '#3b4a5e', '#b9bcc2', '#a5523f', '#2d5a47', '#d9d6ce']
  const out: PropItem[] = []
  PARKING_ROWS.forEach((row, rIdx) => {
    for (let i = 0; i < BAYS; i++) {
      if ((i + rIdx * 3) % 3 === 1) continue
      out.push({
        p: [bayX(i), 0, row.z],
        r: row.face,
        color: palette[(i + rIdx * 2) % palette.length],
      })
    }
  })
  return out
}
