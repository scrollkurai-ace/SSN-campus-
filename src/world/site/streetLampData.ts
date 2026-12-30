import {
  ALUMNI_TREE_ANCHOR,
  BUILDINGS_LAYOUT,
  CLOCK_TOWER_HUB,
  CRICKET_FIELD_ANCHOR,
  DASH_LOOP,
  FOUNTAIN_ANCHOR,
  GANAPATHY_TEMPLE_ANCHOR,
  HOSTEL_MESS_ANCHOR,
  INDOOR_SPORTS_ANCHOR,
  MECH_GROUNDS_ANCHOR,
  OAT_ANCHOR,
  ROAD_SPLINES,
  SHUTTLE_COMPLEX_ANCHOR,
  SNACKS_STORE_ANCHOR,
  SW_LAKE,
  TRACK_OVAL_ANCHOR,
} from '../../data/ssnMapLayout'

export interface StreetLampSpec {
  readonly x: number
  readonly z: number
  /** Yaw in radians (0 = overhanging arm reaches toward -Z, PI = +Z, -PI/2 = +X, PI/2 = -X). */
  readonly heading: number
  /** World XZ directly beneath the overhanging LED bulb tip (center of cone & ground light pool). */
  readonly bulbX: number
  readonly bulbZ: number
}

const ARM_REACH = 1.48
const MIN_SPACING = 15.0

const EXCLUDE_BOXES = [
  ...BUILDINGS_LAYOUT.map((b) => b.bbox),
  SHUTTLE_COMPLEX_ANCHOR.bbox,
  INDOOR_SPORTS_ANCHOR.bbox,
  GANAPATHY_TEMPLE_ANCHOR.bbox,
  HOSTEL_MESS_ANCHOR.bbox,
  SNACKS_STORE_ANCHOR.patio,
  MECH_GROUNDS_ANCHOR.bbox,
  OAT_ANCHOR.stageRect,
]

const insideBox = (x: number, z: number, b: { x0: number; x1: number; z0: number; z1: number }, m: number) =>
  x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m

const insidePoly = (pts: readonly (readonly [number, number])[], x: number, z: number): boolean => {
  let odd = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j]
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) odd = !odd
  }
  return odd
}

/** Distance from point `(px, pz)` to line segment `(ax, az)-(bx, bz)`. */
function distToSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az
  const l2 = dx * dx + dz * dz
  if (l2 < 1e-6) return Math.hypot(px - ax, pz - az)
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2))
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz))
}

const CAMPUS_ROADS = ROAD_SPLINES.filter((r) => r.kind !== 'highway' && r.id !== 'osm-road-529921193')

function adjustPt(id: string, p: readonly [number, number]): [number, number] {
  if (id === 'osm-road-525641240') {
    const [x, z] = p
    if (z >= 63 && z <= 69 && x > 236.2) return [Math.min(x, 240.0), 63.0]
    if (z > 69 && z <= 106 && x > 236.0) return [236.0, z]
  }
  if (id === 'osm-road-384463571' && Math.abs(p[0] + 4.2) < 1 && Math.abs(p[1] + 44.3) < 1) {
    return [-4.2, -47.8]
  }
  return [p[0], p[1]]
}

function isBlocked(x: number, z: number, placed: readonly StreetLampSpec[], skipRoadCheck = false): boolean {
  // Keep poles out of bounds, fountain/clock/alumni aprons, lakes, stadiums & buildings.
  if (x < -420 || x > 475 || z < -180 || z > 195) return true
  if (Math.hypot(x - FOUNTAIN_ANCHOR.center[0], z - FOUNTAIN_ANCHOR.center[1]) < 14.2) return true
  if (Math.hypot(x - CLOCK_TOWER_HUB.center[0], z - CLOCK_TOWER_HUB.center[1]) < 15.6) return true
  if (Math.hypot(x - ALUMNI_TREE_ANCHOR.center[0], z - ALUMNI_TREE_ANCHOR.center[1]) < 9.2) return true
  if (insidePoly(SW_LAKE.polygon, x, z)) return true
  if (insidePoly(CRICKET_FIELD_ANCHOR.polygon, x, z)) return true
  if (insideBox(x, z, TRACK_OVAL_ANCHOR.footballBbox, 2.5)) return true
  for (const b of EXCLUDE_BOXES) if (insideBox(x, z, b, 1.5)) return true
  // Avoid blocking Campus Dash ramp lanes & Main Gate spawn.
  if (Math.hypot(x - 444, z + 4.4) < 8.5) return true
  for (const r of DASH_LOOP.ramps) if (Math.hypot(x - r.p[0], z - r.p[2]) < 5.5) return true
  // Never stand directly on any campus road surface.
  if (!skipRoadCheck) {
    for (const r of CAMPUS_ROADS) {
      const half = Math.max(2.0, r.width / 2) + 0.35
      for (let i = 0; i + 1 < r.points.length; i++) {
        const a = adjustPt(r.id, r.points[i])
        const b = adjustPt(r.id, r.points[i + 1])
        if (distToSeg(x, z, a[0], a[1], b[0], b[1]) < half) return true
      }
    }
  }
  // Keep even non-bunched spacing (~15 m min) across intersections.
  for (const p of placed) if (Math.hypot(p.x - x, p.z - z) < MIN_SPACING) return true
  return false
}

function makeLamp(x: number, z: number, heading: number): StreetLampSpec {
  // Arm extends toward local -Z: world dir = (-sin(heading), -cos(heading)).
  return {
    x: Math.round(x * 100) / 100,
    z: Math.round(z * 100) / 100,
    heading,
    bulbX: Math.round((x - Math.sin(heading) * ARM_REACH) * 100) / 100,
    bulbZ: Math.round((z - Math.cos(heading) * ARM_REACH) * 100) / 100,
  }
}

/**
 * Computes sleek footpath-edge street light placements across every SSN campus corridor (~18–22 m spacing):
 * - OMR Main Gate Boulevard (double-sided, overhanging toward the road)
 * - Alumni Avenue (double-sided)
 * - Clock Tower Park perimeter ring (8 evenly spaced lamps)
 * - Every `ring`, `primary`, and major `walkway` spline in `ROAD_SPLINES` (departments, hostels, sports corridor, stadium approaches)
 */
function buildStreetLamps(): StreetLampSpec[] {
  const out: StreetLampSpec[] = []
  const tryAdd = (x: number, z: number, heading: number, skipRoadCheck = false) => {
    if (!isBlocked(x, z, out, skipRoadCheck)) out.push(makeLamp(x, z, heading))
  }

  // 1. OMR Main Gate Boulevard (both curbs every 20 m, x = 204..448, clear of Main Gate piers & spawn).
  for (let x = 204; x <= 448; x += 20) {
    tryAdd(x, -16.8, Math.PI, true) // north curb -> overhang south (+Z)
    tryAdd(x, 7.8, 0, true)         // south curb -> overhang north (-Z)
  }

  // 2. Alumni Avenue double row (every 20 m, x = 26..166).
  for (let x = 26; x <= 166; x += 20) {
    tryAdd(x, -43.4, Math.PI, true)
    tryAdd(x, -28.6, 0, true)
  }

  // 3. Clock Tower Park ring (8 lamps around r = 16.2 m facing inward toward [38.9, -65.4]).
  for (const deg of [22, 68, 112, 158, 202, 248, 292, 338]) {
    const a = (deg * Math.PI) / 180
    const lx = CLOCK_TOWER_HUB.center[0] + Math.cos(a) * 16.2
    const lz = CLOCK_TOWER_HUB.center[1] + Math.sin(a) * 16.2
    const heading = Math.atan2(Math.cos(a), Math.sin(a)) // points inward (-cos, -sin)
    tryAdd(lx, lz, heading, true)
  }

  // 4. Key straight approach lamps: Sports Corridor (Ladies Hostel <-> Shuttle <-> Indoor Bball) & Stadium approaches.
  for (let z = -118; z <= -66; z += 18) tryAdd(-89.8, z, -Math.PI / 2, true)
  for (const [x, z, h] of [
    [-186, -53.2, Math.PI],
    [-226, -42, Math.PI],
    [-246, -24, 0],
    [-298, -22, 0],
    [-316, 18, 0],
    [-346, 20, 0],
    [-376, 20, 0],
    [252, 105, Math.PI],
    [270, 105, Math.PI],
    [30.5, 42, -Math.PI / 2],
    [3.8, 30, Math.PI / 2],
    [-3.8, -22, -Math.PI / 2],
    [16.5, 4.2, 0],
  ] as const) {
    tryAdd(x, z, h, true)
  }

  // 5. Walk every campus ring, primary, and major walkway spline in `ROAD_SPLINES` (~20 m interval, alternating sides).
  const STEP = 20
  for (const r of CAMPUS_ROADS) {
    if (r.kind === 'walkway' && r.points.length < 3) continue
    const offset = Math.max(2.0, r.width / 2) + 1.35
    let carry = 8
    let side = 1
    for (let i = 0; i + 1 < r.points.length; i++) {
      const a = adjustPt(r.id, r.points[i])
      const b = adjustPt(r.id, r.points[i + 1])
      const dx = b[0] - a[0], dz = b[1] - a[1]
      const segLen = Math.hypot(dx, dz)
      if (segLen < 1.0) continue
      const ux = dx / segLen, uz = dz / segLen
      const nx = -uz, nz = ux
      let d = carry
      while (d <= segLen) {
        const px = a[0] + ux * d + nx * side * offset
        const pz = a[1] + uz * d + nz * side * offset
        // Heading points inward back toward road center (-nx * side, -nz * side).
        const heading = Math.atan2(nx * side, nz * side)
        tryAdd(px, pz, heading)
        side *= -1
        d += STEP
      }
      carry = d - segLen
    }
  }

  return out
}

export const STREET_LAMPS: readonly StreetLampSpec[] = buildStreetLamps()
