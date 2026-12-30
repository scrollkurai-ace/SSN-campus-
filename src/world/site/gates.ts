import type { Batch } from '../../kit'
import { MAIN_GATE } from '../ssnLandmarks'
import { word } from './letters'

const SSN_BLUE = '#0b3d91'
const SSN_DEEP = '#072863'
const CREAM = '#f0ebe0'
const GOLD = '#d99b26'
const TRIM = '#d0cabd'

export const POTS: [number, number][] = [
  [456.5, -18.5], [456.5, 9.7],
  [466.5, -18.5], [466.5, 9.7],
]

/**
 * Grand east OMR Main Entrance Gate at [461.6, -4.4], spanning north-south across the
 * entrance road off Rajiv Gandhi Salai (OMR). Dual-sided lettering faces east (OMR) and west (campus).
 */
export function buildMainGate(b: Batch): void {
  const [gx, gz] = MAIN_GATE.center // [461.6, -4.4]
  const H = MAIN_GATE.height // 11 m
  const span = 22

  // Rotate PI/2 so local +z faces east (+x, OMR highway) and local -z faces west (-x, campus).
  b.at([gx, 0, gz], Math.PI / 2, () => {
    for (const s of [-1, 1]) {
      const px = s * (span / 2 + 1.2)
      // Piers & plinth bases grounded solidly down to y = -0.20.
      b.box('stone', [px, (H - 0.2) / 2, 0], [2.4, H + 0.2, 3.6], { color: CREAM, collide: true })
      b.box('paint', [px, H / 2 - 0.3, 0], [2.56, H - 1.4, 1.3], { color: SSN_BLUE })
      b.box('concrete', [px, 0.35, 0], [2.8, 1.1, 4.0], { color: TRIM, collide: true })
      b.box('paint', [px, H + 0.15, 0], [2.9, 0.35, 4.1], { color: GOLD })
      b.box('stone', [px, H + 0.65, 0], [2.5, 0.7, 3.6], { color: CREAM })
      b.box('lampGlow', [px, H + 1.25, 0], [0.5, 0.4, 0.5], { color: '#ffe5ad' })

      // Security cabin flanking each pier, grounded down to y = -0.20.
      const cx = s * (span / 2 + 4.8)
      b.box('stone', [cx, 1.7, 0], [4.2, 3.8, 4.2], { color: CREAM, collide: true })
      b.box('paint', [cx, 3.7, 0], [4.7, 0.36, 4.7], { color: SSN_BLUE })
      b.box('paint', [cx, 3.94, 0], [4.4, 0.12, 4.4], { color: GOLD })
      b.box('glass', [cx, 2.0, 2.16], [2.8, 1.35, 0.06])
      b.box('glass', [cx, 2.0, -2.16], [2.8, 1.35, 0.06])
    }

    // Sweeping upper arch spanning the full 22 m entrance drive.
    b.box('stone', [0, 8.3, 0], [span + 4.6, 2.5, 3.2], { color: CREAM })
    b.box('paint', [0, 8.3, 0], [span + 4.8, 1.8, 3.44], { color: SSN_BLUE })
    b.box('paint', [0, 9.6, 0], [span + 5.0, 0.28, 3.72], { color: GOLD })
    b.box('paint', [0, 7.0, 0], [span + 4.8, 0.22, 3.56], { color: GOLD })
    b.box('stone', [0, 10.35, 0], [12.0, 1.4, 3.0], { color: CREAM })
    b.box('paint', [0, 10.45, 0], [10.4, 0.9, 3.2], { color: SSN_DEEP })
    b.box('paint', [0, 11.15, 0], [12.6, 0.22, 3.36], { color: GOLD })

    word(b, 'SSN', [0, 10.02, 1.66], 0.82, { color: '#ffffff', stroke: 0.14, depth: 0.08 })
    word(b, 'COLLEGE OF ENGINEERING', [0, 7.9, 1.78], 0.68, { color: '#fff3cf', stroke: 0.13, depth: 0.06 })
    b.at([0, 0, 0], Math.PI, () => {
      word(b, 'SSN', [0, 10.02, 1.66], 0.82, { color: '#ffffff', stroke: 0.14, depth: 0.08 })
      word(b, 'COLLEGE OF ENGINEERING', [0, 7.9, 1.78], 0.68, { color: '#fff3cf', stroke: 0.13, depth: 0.06 })
    })

    for (const s of [-1, 1]) {
      b.box('lampGlow', [s * 6.5, 6.86, 0], [2.4, 0.06, 0.24], { color: '#fff0d0' })
    }
    // Lamp pool cleanly above Main Gate boulevard (0.060).
    b.quad('lampPool', [[-11, 0.078, 6], [11, 0.078, 6], [11, 0.078, -6], [-11, 0.078, -6]], {
      uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
      color: '#ffe1a8',
    })
  })

  for (const [px, pz] of POTS) {
    b.tube('granite', [px, -0.2, pz], [px, 0.42, pz], 0.52, { r2: 0.62, seg: 10, caps: true, color: '#5c5a55' })
    b.collider([px, 0.25, pz], [1.1, 0.5, 1.1])
  }
}
