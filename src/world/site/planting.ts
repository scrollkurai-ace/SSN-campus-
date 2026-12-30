import {
  ALUMNI_AVENUE_ANCHOR,
  CLOCK_TOWER_HUB,
  CRICKET_FIELD_ANCHOR,
  DASH_LOOP,
  GANAPATHY_TEMPLE_ANCHOR,
  GATE_SECURITY_ANCHOR,
  HOSTEL_MESS_ANCHOR,
  INDOOR_SPORTS_ANCHOR,
  MECH_GROUNDS_ANCHOR,
  OAT_ANCHOR,
  ROAD_SPLINES,
  SHUTTLE_COMPLEX_ANCHOR,
  SNACKS_STORE_ANCHOR,
  TRACK_OVAL_ANCHOR,
} from '../../data/ssnMapLayout'
import { rng, type Batch, type PropItem, type PropKind } from '../../kit'
import type { P2, P3 } from '../../types'
import { ALL_LAYOUT_BUILDINGS, SW_LAKE } from '../ssnLandmarks'
import { TREES, type TreeGroup } from './data'
import { POTS } from './gates'
import { adjustRoadPoints } from './osmRoads'
import { STREET_LAMPS } from './streetLampData'

export type Items = Partial<Record<PropKind, PropItem[]>>
const LEAFY = ['#ffffff', '#e6f3ce', '#f2ebc8', '#d7e9bf']

const KINDS: Record<TreeGroup, { kinds: PropKind[]; size: [number, number] }> = {
  avenue: { kinds: ['gulmoharBloom', 'cassiaBloom', 'neem', 'gulmoharBloom'], size: [0.98, 1.28] },
  park: { kinds: ['gulmoharBloom', 'cassiaBloom', 'neem', 'ashoka'], size: [0.88, 1.18] },
  neem: { kinds: ['neem', 'neem', 'gulmohar', 'cassiaBloom'], size: [0.95, 1.28] },
  palm: { kinds: ['palm', 'palm', 'ashoka'], size: [0.92, 1.22] },
  wall: { kinds: ['neem', 'ashoka', 'gulmohar'], size: [0.85, 1.15] },
  hostel: { kinds: ['neem', 'gulmoharBloom', 'cassiaBloom', 'palm'], size: [0.9, 1.18] },
  median: { kinds: ['palm'], size: [0.72, 0.92] },
}

const FLOWERS: PropKind[] = ['bushPink', 'bushYellow', 'bushCoral', 'bushWhite', 'bushPurple']
const BLVD_KINDS: PropKind[] = ['neem', 'gulmoharBloom', 'cassiaBloom', 'palm', 'ashoka']

const add = (o: Items, kind: PropKind, item: PropItem) => (o[kind] ??= []).push(item)

const RENDERED_ROADS = ROAD_SPLINES
  .filter((r) => r.id !== 'osm-road-529921193')
  .map((r) => ({
    id: r.id,
    kind: r.kind,
    halfW: r.kind === 'walkway' ? Math.max(1.8, r.width / 2) : Math.max(2.0, r.width / 2),
    pts: adjustRoadPoints(r.id, r.points as unknown as readonly P2[]),
  }))

const EXTRA_EXCLUDE_BOXES = [
  SHUTTLE_COMPLEX_ANCHOR.bbox,
  INDOOR_SPORTS_ANCHOR.bbox,
  GANAPATHY_TEMPLE_ANCHOR.bbox,
  HOSTEL_MESS_ANCHOR.bbox,
  SNACKS_STORE_ANCHOR.patio,
  MECH_GROUNDS_ANCHOR.bbox,
  OAT_ANCHOR.bbox,
  TRACK_OVAL_ANCHOR.footballBbox,
  // Clear plaza east of relocated Main Canteen entrance (beside Sports Complex)
  { x0: -200.5, x1: -190.5, z0: -53.0, z1: -39.0 },
  ...TRACK_OVAL_ANCHOR.basketballCourts.map((c) => c.bbox),
  ...TRACK_OVAL_ANCHOR.tennisCourts.map((c) => c.bbox),
]

function distToSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az
  const l2 = dx * dx + dz * dz
  if (l2 < 1e-6) return Math.hypot(px - ax, pz - az)
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2))
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz))
}

function distToRect(px: number, pz: number, x0: number, x1: number, z0: number, z1: number): number {
  const dx = Math.max(x0 - px, 0, px - x1)
  const dz = Math.max(z0 - pz, 0, pz - z1)
  return Math.hypot(dx, dz)
}

/**
 * Minimum distance from `(x, z)` to ANY rendered road asphalt edge, Main Gate boulevard,
 * or Alumni Avenue edge (`< 0` means directly on asphalt, `< 2.0` violates the tree setback).
 */
export function roadEdgeClearance(x: number, z: number): number {
  let min = Infinity
  for (const r of RENDERED_ROADS) {
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const a = r.pts[i], b = r.pts[i + 1]
      const c = distToSeg(x, z, a[0], a[1], b[0], b[1]) - r.halfW
      if (c < min) min = c
    }
  }
  const aa = ALUMNI_AVENUE_ANCHOR.bbox
  const gateDist = distToRect(x, z, 402, 462, -15.0, 6.2)
  const alumDist = distToRect(x, z, aa.x0, aa.x1, aa.z0, aa.z1)
  return Math.min(min, gateDist, alumDist)
}

const insideAnyBldg = (x: number, z: number, margin = 2) =>
  ALL_LAYOUT_BUILDINGS.some((b) => x > b.bbox.x0 - margin && x < b.bbox.x1 + margin && z > b.bbox.z0 - margin && z < b.bbox.z1 + margin)

const insideAnyExcluded = (x: number, z: number, margin = 1.6) =>
  EXTRA_EXCLUDE_BOXES.some((b) => x > b.x0 - margin && x < b.x1 + margin && z > b.z0 - margin && z < b.z1 + margin)

const insidePoly = (pts: readonly [number, number][], x: number, z: number) =>
  pts.reduce((odd, [ax, az], i) => {
    const [bx, bz] = pts[(i + 1) % pts.length]
    return az > z !== bz > z && x < ax + ((bx - ax) * (z - az)) / (bz - az) ? !odd : odd
  }, false)

const nearHubOrWalk = (x: number, z: number) =>
  Math.hypot(x, z) < 14.5 ||
  Math.hypot(x - CLOCK_TOWER_HUB.center[0], z - CLOCK_TOWER_HUB.center[1]) < 16.0 ||
  Math.hypot(x - 285, z + 82.1) < 9.5 ||
  (Math.abs(x) < 3.6 && z >= -49.5 && z <= 46.2) ||
  (Math.abs(z + 47.0) < 3.6 && x >= -2.5 && x <= 41.5) ||
  (Math.abs(z) < 3.6 && x >= -15.6 && x <= 23.6) ||
  (Math.abs(z - 25.0) < 3.6 && x >= 0 && x <= 17.0) ||
  (Math.abs(x - 30.5) < 3.6 && z >= 5.5 && z <= 46.2)

function isBlockedForTree(x: number, z: number): boolean {
  if (roadEdgeClearance(x, z) < 2.0) return true
  if (insideAnyBldg(x, z, 2.0) || insideAnyExcluded(x, z, 1.5)) return true
  if (nearHubOrWalk(x, z)) return true
  if (insidePoly(SW_LAKE.polygon as [number, number][], x, z)) return true
  if (insidePoly(CRICKET_FIELD_ANCHOR.polygon as [number, number][], x, z)) return true
  if (insidePoly(TRACK_OVAL_ANCHOR.polygon as [number, number][], x, z)) return true
  if (Math.hypot(x - GATE_SECURITY_ANCHOR.spawn[0], z - GATE_SECURITY_ANCHOR.spawn[2]) < 9.0) return true
  if (DASH_LOOP.ramps.some((r) => Math.hypot(x - r.p[0], z - r.p[2]) < 6.0)) return true
  return false
}

function isBlockedForShrub(x: number, z: number): boolean {
  if (roadEdgeClearance(x, z) < 0.75) return true
  if (insideAnyBldg(x, z, 0.8) || insideAnyExcluded(x, z, 0.6)) return true
  if (nearHubOrWalk(x, z)) return true
  if (insidePoly(SW_LAKE.polygon as [number, number][], x, z)) return true
  if (insidePoly(CRICKET_FIELD_ANCHOR.polygon as [number, number][], x, z)) return true
  if (insidePoly(TRACK_OVAL_ANCHOR.polygon as [number, number][], x, z)) return true
  return false
}

const TREE_SPACING = 8.5
const LAMP_TREE_CLEARANCE = 4.8

export function plants(): Items {
  const o: Items = {}
  const r = rng(47)
  const placedTrees: P2[] = []

  const placeTree = (kind: PropKind, x: number, z: number, s: number, color: string): boolean => {
    if (isBlockedForTree(x, z)) return false
    if (STREET_LAMPS.some((l) => Math.hypot(l.x - x, l.z - z) < LAMP_TREE_CLEARANCE)) return false
    if (placedTrees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < TREE_SPACING)) return false
    placedTrees.push([x, z])
    add(o, kind, { p: [x, 0, z], r: r() * 6.28, s, color })
    return true
  }

  // 1. Existing campus groves & avenues (strictly filtered off every road, court, building & lake!)
  TREES.forEach(([group, x, z], i) => {
    const { kinds, size } = KINDS[group]
    placeTree(kinds[i % kinds.length], x, z, size[0] + r() * (size[1] - size[0]), LEAFY[i % LEAFY.length])
  })

  // 2. Dual-side boulevard trees cleanly lining grass verges (2.8 m off asphalt edge) along every campus road!
  let blvdIdx = 0
  const BLVD_STEP = 24
  for (const road of RENDERED_ROADS) {
    if (road.kind === 'highway') continue
    if (road.kind === 'walkway' && road.pts.length < 3) continue
    const vergeOffset = road.halfW + 2.85 // ~2.85 m off asphalt edge (strictly inside 2.2..3.5 m spec!)
    let carry = 10
    for (let i = 0; i + 1 < road.pts.length; i++) {
      const a = road.pts[i], b = road.pts[i + 1]
      const dx = b[0] - a[0], dz = b[1] - a[1]
      const len = Math.hypot(dx, dz)
      if (len < 1.0) continue
      const ux = dx / len, uz = dz / len
      const nx = -uz, nz = ux
      let d = carry
      while (d <= len) {
        const cx = a[0] + ux * d, cz = a[1] + uz * d
        for (const side of [-1, 1] as const) {
          const px = cx + nx * side * vergeOffset
          const pz = cz + nz * side * vergeOffset
          const kind = BLVD_KINDS[(blvdIdx + (side > 0 ? 0 : 2)) % BLVD_KINDS.length]
          if (placeTree(kind, px, pz, 0.94 + r() * 0.28, LEAFY[blvdIdx % LEAFY.length])) {
            blvdIdx += 1
          }
        }
        d += BLVD_STEP
      }
      carry = d - len
    }
  }

  // 3. Fan palms framing the outer grounds around the bougainvillea halo.
  for (const [px, pz, sc] of [
    [-14.2, 16.5, 1.05],
    [14.2, 22.0, 1.0],
    [16.8, -18.2, 0.96],
    [-13.5, 29.0, 1.1],
    [20.0, 14.5, 1.08],
    [19.5, -24.0, 1.02],
  ] as const) {
    placeTree('palm', px, pz, sc, '#ffffff')
  }

  const shrub = (kind: PropKind, x: number, y: number, z: number, s: number, color?: string) => {
    if (isBlockedForShrub(x, z)) return
    add(o, kind, { p: [x, y, z], r: r() * 6.28, s, color })
  }

  // Gate entry pots & raised floral welcome curbs flanking the open OMR boulevard (NO gate fountain!).
  POTS.forEach(([x, z], i) => {
    if (!insideAnyBldg(x, z, 0.8)) add(o, FLOWERS[i % FLOWERS.length], { p: [x, 0.36, z], r: r() * 6.28, s: 0.56 })
  })
  for (let x = 417; x <= 443; x += 2.6) {
    shrub(FLOWERS[Math.round(x) % FLOWERS.length], x, 0.25, -16.0, 0.62)
    shrub(FLOWERS[Math.round(x + 2) % FLOWERS.length], x, 0.25, 7.2, 0.62)
  }
  // Tropical shrub palms & bougainvillea lining the wide entrance boulevard shoulders.
  for (let x = 212; x <= 406; x += 14) {
    shrub('shrubPalm', x, 0, -17.0, 0.72 + r() * 0.25)
    shrub('shrubPalm', x + 4, 0, 7.6, 0.72 + r() * 0.25)
    shrub(FLOWERS[Math.round(x) % FLOWERS.length], x + 7, 0, -16.8, 0.65 + r() * 0.2)
    shrub(FLOWERS[Math.round(x + 3) % FLOWERS.length], x - 3, 0, 7.4, 0.65 + r() * 0.2)
  }

  // Alumni Avenue blooming floral borders alongside the batch plaques.
  for (let x = 24; x <= 162; x += 6.5) {
    shrub(FLOWERS[Math.round(x) % FLOWERS.length], x, 0, -43.0, 0.58 + r() * 0.2)
    shrub(FLOWERS[Math.round(x + 2) % FLOWERS.length], x + 1.5, 0, -29.0, 0.58 + r() * 0.2)
    if (Math.round(x) % 13 === 0) {
      shrub('shrubPalm', x + 3, 0, -43.4, 0.68)
    }
  }

  // Clock Tower monolith outer floral ring (`[38.9, -65.4]`, clear of r=14.4 apron & walkways!).
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2
    const deg = ((a * 180) / Math.PI) % 90
    if (deg < 16 || deg > 74) continue
    const fr = 16.0 + (i % 2) * 0.7
    shrub(FLOWERS[i % FLOWERS.length], 38.9 + Math.cos(a) * fr, 0, -65.4 + Math.sin(a) * fr, 0.62 + r() * 0.2)
  }

  // Vibrant department entrance flower beds (including relocated Main Canteen beside Sports Complex, clean Main Aud lawn).
  const beds: [number, number, number, number][] = [
    [54, 72, 27.6, 27.6],     // IT Department front flower strip
    [80, 96, 28.0, 28.0],     // CSE Department front flower strip
    [22, 42, 7.6, 7.6],       // CDC facing Central Library & Fountain Hub
    [-34, -17, 6.8, 6.8],     // Admin facing Circular Fountain Hub
    [12, 58, 132.5, 132.5],   // Civil & EEE north courtyard flowers
    [12, 58, 173.5, 173.5],   // Civil & EEE south flowers
    [-9, 9, -52.8, -52.8],    // Ashwins Store south flowers
    [-198.6, -198.6, -51.4, -47.8], // Main Canteen east entrance (north side)
    [-198.6, -198.6, -43.6, -40.0], // Main Canteen east entrance (south side)
    [18, 27, 37.6, 37.6],     // Central Library south-west flowers
    [34, 43, 37.6, 37.6],     // Central Library south-east flowers
    [-216, -182, 44, 44],     // SW Lakefront scenic flower border
    [-166, -142, 72, 72],     // Physics & Chem Lakefront flowers
  ]
  beds.forEach(([x0, x1, z0, z1], bi) => {
    const steps = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / 3.8))
    for (let s = 0; s <= steps; s++) {
      const t = s / steps
      shrub(FLOWERS[(s + bi) % FLOWERS.length], x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, 0.56 + r() * 0.2)
    }
  })

  return o
}

export function buildHedges(_b: Batch): void {
  // Clock Tower Park curved terraced hedges are built inside `tower.tsx`.
}

export function lamps(): PropItem[] {
  // Replaced by instanced curved-arm `StreetLights.tsx` with dynamic LED bulbs, cones, pools & PointLight pool.
  return []
}

export const BICYCLES: { id: string; p: P3; heading: number; color?: string }[] = [
  { id: 'gate-1', p: [442, 0, 4], heading: Math.PI / 2, color: '#0b3d91' },
  { id: 'clock-1', p: [55.5, 0, -61.5], heading: Math.PI / 2, color: '#d99b26' },
  { id: 'lib-1', p: [38, 0, 38.8], heading: 0, color: '#2b7a5e' },
  { id: 'mech-1', p: [-118, 0, -14], heading: 0, color: '#a5523f' },
  { id: 'snu-1', p: [-233, 0, -12], heading: 0, color: '#0f766e' },
]

export function farTrees(): Items {
  const o: Items = {}
  const r = rng(73)
  const put = (x: number, z: number) => {
    if (insidePoly(SW_LAKE.polygon as [number, number][], x, z)) return
    if (roadEdgeClearance(x, z) < 2.5) return
    add(o, r() < 0.55 ? 'neem' : r() < 0.8 ? 'palm' : 'ashoka', {
      p: [x, 0, z],
      r: r() * 6.28,
      s: 1.1 + r() * 1.1,
      color: LEAFY[Math.floor(r() * 4)],
    })
  }
  for (let i = 0; i < 36; i++) put(-480 + r() * 940, -250 - r() * 140)
  for (let i = 0; i < 24; i++) put(-480 - r() * 120, -220 + r() * 420)
  for (let i = 0; i < 28; i++) put(140 + r() * 340, 210 + r() * 140)
  return o
}
