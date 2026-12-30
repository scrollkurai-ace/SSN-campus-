import { court, type Batch, type BoxCollider } from '../../kit'
import { MECH_CRICKET_SPOT, MECH_FOOTBALL_SPOT } from '../../data/ssnMapLayout'
import { OUTER_BOUNDS, SPORTS_ZONES } from '../ssnLandmarks'
import { BASKETBALL, CRICKET_OVAL, FOOTBALL_GROUND, TENNIS_COURTS, type Rect } from './data'
import { siteLayers } from './layers'
import { partition, type Border, type Cell } from './partition'

let cached: { cells: Cell[]; borders: Border[] } | undefined
export const siteGround = () => (cached ??= partition(siteLayers()))

const slab = (r: Rect, top: number, bottom: number): BoxCollider => ({
  p: [(r.x0 + r.x1) / 2, (top + bottom) / 2, (r.z0 + r.z1) / 2],
  h: [(r.x1 - r.x0) / 2, (top - bottom) / 2, (r.z1 - r.z0) / 2],
})

const TILE = 45
function tiles({ x0, x1, z0, z1 }: Rect, bottom: number): BoxCollider[] {
  const nx = Math.ceil((x1 - x0) / TILE)
  const nz = Math.ceil((z1 - z0) / TILE)
  const w = (x1 - x0) / nx
  const d = (z1 - z0) / nz
  return Array.from({ length: nx * nz }, (_, i) => {
    const x = x0 + (i % nx) * w
    const z = z0 + Math.floor(i / nx) * d
    return slab({ x0: x, x1: x + w, z0: z, z1: z + d }, 0, bottom)
  })
}

/** Non-overlapping flat ground slabs spanning the entire real OSM campus + outer lakes (`OUTER_BOUNDS`). */
export function groundColliders(): BoxCollider[] {
  return tiles(OUTER_BOUNDS, -2)
}

export function buildEdges(_b: Batch, _borders: readonly Border[]): void {
  // Real OSM ground borders blend organically with lush lawn verges & smooth road ribbons.
}

/** Courts, Main Cricket oval & pitch, Football/Track, and Mech Grounds evening cricket pitch! */
export function buildCourts(b: Batch): void {
  // Two real OSM Basketball Courts (oriented north-south, ry = PI / 2!).
  for (const c of BASKETBALL) {
    const cx = (c.x0 + c.x1) / 2
    const cz = (c.z0 + c.z1) / 2
    court(b, 'basketball', [cx, 0.048, cz], Math.PI / 2, {
      margin: [1.0, 1.0],
      inner: '#1a4c94',
      outer: '#a5523f',
    })
  }

  // Two real OSM Tennis Courts.
  for (const c of TENNIS_COURTS) {
    const cx = (c.x0 + c.x1) / 2
    const cz = (c.z0 + c.z1) / 2
    court(b, 'tennis', [cx, 0.048, cz], Math.PI / 2, {
      margin: [1.0, 0.8],
      inner: '#2d6fa0',
      outer: '#8f4d43',
    })
  }

  // Main Cricket Ground oval boundary rope & 20 m clay pitch.
  const [ox, oz] = SPORTS_ZONES.cricketCenter
  const rx = (CRICKET_OVAL.x1 - CRICKET_OVAL.x0) / 2 - 2.0
  const rz = (CRICKET_OVAL.z1 - CRICKET_OVAL.z0) / 2 - 2.0
  const segs = 48
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2
    const a1 = ((i + 1) / segs) * Math.PI * 2
    const x0 = ox + Math.cos(a0) * rx, z0 = oz + Math.sin(a0) * rz
    const x1 = ox + Math.cos(a1) * rx, z1 = oz + Math.sin(a1) * rz
    const len = Math.hypot(x1 - x0, z1 - z0)
    const ry = Math.atan2(-(z1 - z0), x1 - x0)
    b.box('line', [(x0 + x1) / 2, 0.107, (z0 + z1) / 2], [len + 0.06, 0.05, 0.18], { rot: [0, ry, 0] })
    if (i % 2 === 0) {
      const ix0 = ox + Math.cos(a0) * rx * 0.56, iz0 = oz + Math.sin(a0) * rz * 0.56
      const ix1 = ox + Math.cos(a1) * rx * 0.56, iz1 = oz + Math.sin(a1) * rz * 0.56
      const ilen = Math.hypot(ix1 - ix0, iz1 - iz0)
      const iry = Math.atan2(-(iz1 - iz0), ix1 - ix0)
      b.box('line', [(ix0 + ix1) / 2, 0.087, (iz0 + iz1) / 2], [ilen, 0.01, 0.12], { rot: [0, iry, 0] })
    }
  }
  b.quad('earth', [[ox - 10.6, 0.055, oz + 1.6], [ox + 10.6, 0.055, oz + 1.6], [ox + 10.6, 0.055, oz - 1.6], [ox - 10.6, 0.055, oz - 1.6]], { color: '#cfba8e' })

  // Football pitch markings.
  const fx = (FOOTBALL_GROUND.x0 + FOOTBALL_GROUND.x1) / 2
  const fz = (FOOTBALL_GROUND.z0 + FOOTBALL_GROUND.z1) / 2
  const fw = FOOTBALL_GROUND.x1 - FOOTBALL_GROUND.x0 - 4
  const fl = FOOTBALL_GROUND.z1 - FOOTBALL_GROUND.z0 - 4
  b.box('line', [fx, 0.087, fz], [fw, 0.01, 0.16])
  b.box('line', [fx - fw / 2, 0.087, fz], [0.16, 0.01, fl])
  b.box('line', [fx + fw / 2, 0.087, fz], [0.16, 0.01, fl])
  b.box('line', [fx, 0.087, fz - fl / 2], [fw, 0.01, 0.16])
  b.box('line', [fx, 0.087, fz + fl / 2], [fw, 0.01, 0.16])

  // Mech Grounds dual-sport layout: Cricket pitch (north) + 5-a-side Football markings (south).
  const [mx, mz] = MECH_CRICKET_SPOT.center
  b.quad('earth', [[mx - 10.6, 0.055, mz + 1.5], [mx + 10.6, 0.055, mz + 1.5], [mx + 10.6, 0.055, mz - 1.5], [mx - 10.6, 0.055, mz - 1.5]], { color: '#d6c196' })
  for (const sx of [-7.5, 7.5]) {
    b.quad('line', [[mx + sx - 0.08, 0.082, mz + 1.3], [mx + sx + 0.08, 0.082, mz + 1.3], [mx + sx + 0.08, 0.082, mz - 1.3], [mx + sx - 0.08, 0.082, mz - 1.3]])
  }
  const fb = MECH_FOOTBALL_SPOT.bbox
  const fcx = (fb.x0 + fb.x1) / 2, fcz = (fb.z0 + fb.z1) / 2
  const fbw = fb.x1 - fb.x0, fbl = fb.z1 - fb.z0
  b.box('line', [fcx, 0.084, fb.z0], [fbw, 0.01, 0.14])
  b.box('line', [fcx, 0.084, fb.z1], [fbw, 0.01, 0.14])
  b.box('line', [fb.x0, 0.084, fcz], [0.14, 0.01, fbl])
  b.box('line', [fb.x1, 0.084, fcz], [0.14, 0.01, fbl])
  b.box('line', [fcx, 0.084, fcz], [0.14, 0.01, fbl])
  // Penalty boxes & center circle approximation.
  for (const side of [-1, 1] as const) {
    const px = side < 0 ? fb.x0 + 3.2 : fb.x1 - 3.2
    b.box('line', [px, 0.084, fcz], [0.12, 0.01, 6.2])
    b.box('line', [side < 0 ? fb.x0 + 1.6 : fb.x1 - 1.6, 0.084, fcz - 3.1], [3.2, 0.01, 0.12])
    b.box('line', [side < 0 ? fb.x0 + 1.6 : fb.x1 - 1.6, 0.084, fcz + 3.1], [3.2, 0.01, 0.12])
  }
  for (let i = 0; i < 20; i++) {
    const a0 = (i / 20) * Math.PI * 2, a1 = ((i + 1) / 20) * Math.PI * 2
    const x0 = fcx + Math.cos(a0) * 2.2, z0 = fcz + Math.sin(a0) * 2.2
    const x1 = fcx + Math.cos(a1) * 2.2, z1 = fcz + Math.sin(a1) * 2.2
    b.box('line', [(x0 + x1) / 2, 0.084, (z0 + z1) / 2], [Math.hypot(x1 - x0, z1 - z0) + 0.04, 0.01, 0.12], { rot: [0, Math.atan2(-(z1 - z0), x1 - x0), 0] })
  }
}
