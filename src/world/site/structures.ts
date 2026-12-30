import * as THREE from 'three'
import { beam, putProp, type Batch, type MatKey } from '../../kit'
import type { P2, P3 } from '../../types'
import { OAT_STAGE } from '../ssnLandmarks'
import { BASKETBALL, TENNIS_COURTS } from './data'
import { BAY, BAYS, PARKING_ROWS, bayX, cars } from './parking'
import type { Nets } from './nets'

const SSN_BLUE = '#0b3d91'
const GOLD = '#d99b26'

export interface Seat { id: string; p: P3; heading: number }

const flat = (b: Batch, mat: MatKey, x0: number, x1: number, z0: number, z1: number, y: number, color?: string) =>
  b.quad(mat, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], { color })

/**
 * Raised garden welcome curbs flanking the open east OMR entrance boulevard (NO fountain at Main Gate;
 * the grand Central Fountain sits inside the Clock Tower plaza between CDC and Admin/Mech/M.E).
 */
function buildEntranceGardenCurbs(b: Batch): void {
  for (const [z, c] of [[-15.2, '#0b3d91'], [6.4, '#0b3d91']] as const) {
    b.box('concrete', [430, 0.04, z], [28, 0.48, 2.2], { color: '#d6d1c6', collide: true })
    b.box('earth', [430, 0.27, z], [26.8, 0.06, 1.6], { color: '#654b38' })
    b.box('paint', [430, 0.16, z + (z < 0 ? 1.14 : -1.14)], [28.1, 0.1, 0.08], { color: GOLD })
    b.box('paint', [430, 0.06, z + (z < 0 ? 1.14 : -1.14)], [28.1, 0.1, 0.08], { color: c })
  }
}

function parkBench(b: Batch, p: P3, r: number, color = SSN_BLUE): void {
  b.at(p, r, () => {
    for (const z of [-0.16, -0.01, 0.14]) b.box('paint', [0, 0.44, z], [1.8, 0.05, 0.12], { color })
    for (const y of [0.64, 0.82]) b.box('paint', [0, y, 0.24 + (y - 0.62) * 0.14], [1.8, 0.12, 0.04], { rot: [0.15, 0, 0], color })
    for (const x of [-0.72, 0.72]) {
      b.box('paint', [x, 0.15, -0.1], [0.07, 0.54, 0.07], { color: '#2b313a', omit: 'Y' })
      beam(b, 'paint', [x, -0.12, 0.18], [x, 0.9, 0.28], 0.06, 0.06, { color: '#2b313a' })
    }
    b.collider([0, 0.24, 0], [1.8, 0.48, 0.44])
    b.collider([0, 0.68, 0.26], [1.8, 0.48, 0.1])
  })
}

/** Hangout benches outside bougainvillea halo (r > 14.5), moved Clock Tower [38.9, -65.4], Ashwins, Alumni Ave, and SW Lakefront. */
const BENCH_DEFS: [P3, number, string][] = [
  [[-11.4, 0, -11.4], Math.PI * 0.75, SSN_BLUE],
  [[11.4, 0, -11.4], -Math.PI * 0.75, SSN_BLUE],
  [[-11.4, 0, 11.4], Math.PI * 0.25, SSN_BLUE],
  [[11.4, 0, 11.4], -Math.PI * 0.25, SSN_BLUE],
  [[23.1, 0, -65.4], -Math.PI / 2, '#9e533c'],
  [[54.7, 0, -65.4], Math.PI / 2, '#9e533c'],
  [[27.5, 0, -76.8], Math.PI * 0.75, '#9e533c'],
  [[50.3, 0, -76.8], -Math.PI * 0.75, '#9e533c'],
  [[13.5, 0, -64.5], -Math.PI / 2, '#c2410c'], // Ashwins Store seating (clear of door & chai/order)
  [[52, 0, -32.5], 0, SSN_BLUE],
  [[104, 0, -32.5], 0, SSN_BLUE],
  [[-198, 0, 56], Math.PI, '#0f766e'], // SW Lakefront scenic bench
]

export const SEATS: Seat[] = BENCH_DEFS.map(([p, heading], i) => ({
  id: `ssn-bench-${i}`,
  p: [p[0], 0.46, p[2]] as P3,
  heading,
}))

function buildOatBase(b: Batch): void {
  const { x0, x1, z0, z1 } = OAT_STAGE.rect
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
  b.box('concrete', [cx, 0.15, cz], [x1 - x0, 0.7, z1 - z0], { color: '#d4cec2', collide: true })
  b.box('paint', [cx, 0.46, z1 + 0.06], [x1 - x0, 0.14, 0.12], { color: SSN_BLUE })
}

function hoopNS(b: Batch, nets: Nets, cx: number, cz: number, side: 1 | -1, halfLen: number): void {
  const base = cz + side * (halfLen + 0.8), board = cz + side * (halfLen - 0.35), ring = cz + side * (halfLen - 0.72)
  b.tube('paint', [cx, 0, base], [cx, 3.25, base], 0.095, { seg: 10, color: '#2e3848' })
  beam(b, 'paint', [cx, 3.15, base], [cx, 3.35, board + side * 0.05], 0.12, 0.14, { color: '#2e3848' })
  b.box('paint', [cx, 3.42, board], [1.8, 1.05, 0.04], { color: '#f5f6f8' })
  b.geometry('paint', new THREE.TorusGeometry(0.23, 0.018, 6, 18).rotateX(Math.PI / 2), [cx, 3.05, ring], { color: '#e8622a' })
  for (let i = 0; i < 6; i++) {
    const p = (a: number, r: number, y: number): P3 => [cx + Math.cos(a) * r, y, ring + Math.sin(a) * r]
    const a0 = (i / 6) * Math.PI * 2, a1 = ((i + 1) / 6) * Math.PI * 2
    nets.panel([p(a0, 0.14, 2.65), p(a1, 0.14, 2.65), p(a1, 0.23, 3.05), p(a0, 0.23, 3.05)], '#ffffff', 0.05)
  }
  b.box('fabric', [cx, 0.9, base], [0.34, 1.75, 0.34], { color: SSN_BLUE, omit: 'y' })
  b.collider([cx, 1.7, base], [0.36, 3.4, 0.36])
}

function tennisNet(b: Batch, nets: Nets, cx: number, cz: number, w: number): void {
  const hw = w / 2 + 0.3
  for (const s of [-1, 1]) {
    b.tube('paint', [cx + s * hw, 0, cz], [cx + s * hw, 1.08, cz], 0.045, { seg: 8, caps: true, color: '#1f362c' })
    b.collider([cx + s * hw, 0.55, cz], [0.1, 1.1, 0.1])
  }
  nets.fence([cx - hw, cz], [cx + hw, cz], 0.04, 1.0, '#1d2422', 0.05)
  b.box('paint', [cx, 1.0, cz], [hw * 2, 0.07, 0.03], { color: '#f4f4f0' })
  b.collider([cx, 0.5, cz], [hw * 2, 1.0, 0.08])
}

function floodlight(b: Batch, [x, z]: P2, h: number, towards: P2, pool: number): void {
  const a = Math.atan2(x - towards[0], z - towards[1])
  b.tube('paint', [x, 0, z], [x, h, z], 0.14, { r2: 0.075, seg: 8, color: '#8f969b' })
  b.collider([x, 2, z], [0.34, 4, 0.34])
  b.at([x, h, z], a, () => {
    b.box('paint', [0, 0, 0], [2.1, 0.08, 0.08], { color: '#7d8489' })
    for (const dx of [-0.7, 0, 0.7]) b.box('lampGlow', [dx, 0.02, -0.18], [0.44, 0.3, 0.04], { rot: [-0.55, 0, 0], omit: 'Z' })
  })
  const [px, pz] = towards
  b.quad('lampPool', [[px - pool, 0.078, pz + pool], [px + pool, 0.078, pz + pool], [px + pool, 0.078, pz - pool], [px - pool, 0.078, pz - pool]], { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] })
}

function buildSports(b: Batch, nets: Nets): void {
  for (const c of BASKETBALL) {
    const cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2
    hoopNS(b, nets, cx, cz, -1, (c.z1 - c.z0) / 2)
    hoopNS(b, nets, cx, cz, 1, (c.z1 - c.z0) / 2)
  }
  for (const t of TENNIS_COURTS) tennisNet(b, nets, (t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2, t.x1 - t.x0)
  // Tournament-grade floodlights & stumps on CRICKET_OVAL live in `CricketStadium.tsx`.
  floodlight(b, [-156, -28], 10, [-139, -7], 20)
}

function buildParkingMarkings(b: Batch): void {
  for (const { p: [x, , z] } of cars()) flat(b, 'asphalt', x - 0.95, x + 0.95, z - 2.05, z + 2.05, 0.05, '#545960')
  for (const { z } of PARKING_ROWS) for (let i = 0; i <= BAYS; i++) flat(b, 'line', bayX(i) - BAY / 2 - 0.05, bayX(i) - BAY / 2 + 0.05, z - 2.4, z + 2.4, 0.082)
}

export function buildStructures(b: Batch, nets: Nets): void {
  buildEntranceGardenCurbs(b)
  buildOatBase(b)
  for (const [p, r, c] of BENCH_DEFS) parkBench(b, p, r, c)
  buildSports(b, nets)
  buildParkingMarkings(b)
  for (const [x, z] of [[40, -34], [90, -34], [140, -34], [14.5, 38], [-18, 12], [-126, 12], [122, 74]] as const) {
    putProp(b, 'dustbin', [x, 0, z], 0)
  }
}
