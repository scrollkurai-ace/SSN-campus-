import type { Batch } from '../../kit'
import { OMR_ROAD_X } from '../ssnLandmarks'
import { SHELLS } from './data'

const SSN_BLUE = '#0b3d91'
const SSN_DEEP = '#072863'
const CREAM = '#f0ebe0'
const GOLD = '#d99b26'

export function buildShells(b: Batch): void {
  const pv = SHELLS.pavilion
  const px = (pv.x0 + pv.x1) / 2, pz = (pv.z0 + pv.z1) / 2
  const pw = pv.x1 - pv.x0, pd = pv.z1 - pv.z0
  b.box('concrete', [px, 0.15, pz], [pw, 0.7, pd], { color: '#d0cbc0', collide: true })
  b.box('stone', [px, 2.2, pz + 1.4], [pw - 1.2, 3.4, pd - 3.0], { color: CREAM, collide: true })
  b.box('paint', [px, 4.15, pz], [pw + 0.8, 0.38, pd + 0.8], { color: SSN_BLUE })
  b.box('paint', [px, 4.44, pz], [pw + 0.3, 0.16, pd + 0.3], { color: GOLD })

  // Three SSN yellow-and-blue campus buses parked north of Main Gate.
  // Strict separation: body width 2.50, blue band 2.62 (+0.06/side), glass 2.68 (separate Y), 4 grounded wheels at y = 0.
  for (let i = 0; i < 3; i++) {
    const bx = 468, bz = -36 - i * 14
    b.box('paint', [bx, 1.65, bz], [9.4, 2.46, 2.5], { color: '#e6b128', collide: true })
    b.box('paint', [bx, 1.05, bz], [9.52, 0.62, 2.62], { color: SSN_BLUE })
    b.box('glass', [bx, 2.15, bz], [8.1, 0.76, 2.68])
    b.box('glass', [bx + 4.74, 2.15, bz], [0.06, 0.9, 2.26])
    b.box('paint', [bx, 2.96, bz], [8.8, 0.16, 2.3], { color: '#f2efe8' })
    // Four grounded rubber wheels touching exact y = 0.00 (radius 0.42, center y = 0.42).
    for (const wx of [bx - 2.9, bx + 2.9]) {
      for (const side of [-1, 1]) {
        const zIn = bz + side * 1.02
        const zOut = bz + side * 1.32
        b.tube('asphalt', [wx, 0.42, zIn], [wx, 0.42, zOut], 0.42, { seg: 12, caps: true, color: '#20242a' })
        b.tube('steel', [wx, 0.42, zOut + side * 0.01], [wx, 0.42, zOut + side * 0.03], 0.2, { seg: 8, caps: true, color: '#bfc5cc' })
      }
    }
  }
}

export function buildSurroundings(b: Batch): void {
  const towers: [x: number, z: number, w: number, d: number, h: number, c: string][] = [
    [640, -180, 32, 48, 42, '#536c88'],
    [655, -90, 36, 56, 58, '#47617f'],
    [645, 20, 30, 44, 38, '#607690'],
    [660, 120, 34, 52, 50, '#3d5876'],
    [635, 220, 32, 42, 34, '#506a86'],
  ]
  for (const [x, z, w, d, h, color] of towers) {
    b.box('stone', [x, (h - 0.2) / 2, z], [w, h + 0.2, d], { color })
    // Wide +0.9 m glass offset per side eliminates far-distance z-fighting at far = 1500.
    b.box('glass', [x, h * 0.54, z], [w + 1.8, h * 0.72, d + 1.8], { color: '#7ea2c4' })
    b.box('concrete', [x, h + 0.45, z], [w + 2.2, 0.9, d + 2.2], { color: '#c4cad2' })
    b.box('paint', [x, h + 1.8, z], [w * 0.65, 2.0, d * 0.65], { color: SSN_DEEP })
  }
  for (const gz of [-90, 90]) {
    b.box('steel', [OMR_ROAD_X + 75, 3.9, gz], [0.3, 8.2, 0.3])
    b.box('steel', [OMR_ROAD_X + 100, 3.9, gz], [0.3, 8.2, 0.3])
    b.box('steel', [OMR_ROAD_X + 87.5, 7.6, gz], [25.4, 0.32, 0.25])
    b.box('paint', [OMR_ROAD_X + 87.5, 7.7, gz], [9.5, 1.5, 0.35], { color: '#1b6d43' })
  }
}
