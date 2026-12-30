import * as THREE from 'three'
import type { Batch, BoxCollider } from '../../kit'
import type { P2 } from '../../types'
import { ALL_LAYOUT_BUILDINGS } from '../ssnLandmarks'
import { BUILDINGS } from '../buildings'
import type { BuildingLayout } from '../../data/ssnMapLayout'

const ENTERABLE_IDS = new Set<string>(BUILDINGS.map((b) => b.id))

const CATEGORY_COLORS: Record<string, { wall: string; band: string; roof: string }> = {
  department: { wall: '#f0e9dc', band: '#0b3d91', roof: '#b8c1cd' },
  academic: { wall: '#efe8db', band: '#0b3d91', roof: '#bcc4d0' },
  admin: { wall: '#f2eadc', band: '#9b4a37', roof: '#c4b8aa' },
  snu: { wall: '#e6eff3', band: '#0f766e', roof: '#b5c8ce' },
  'hostel-boys': { wall: '#ece2d4', band: '#a84b36', roof: '#c1b2a6' },
  'hostel-girls': { wall: '#f0e4de', band: '#9a4350', roof: '#c9b7b5' },
  food: { wall: '#f4e9d8', band: '#b8621f', roof: '#cab597' },
  'food-stall': { wall: '#f5ecdc', band: '#c26b09', roof: '#9a4c3b' },
  residential: { wall: '#e9e4da', band: '#475c74', roof: '#bcc0c7' },
  campus: { wall: '#e8e4dc', band: '#344f72', roof: '#bfc3c8' },
}

const FRAME_COLOR = '#2d343d'

/** Drops near-duplicate consecutive vertices and ensures CCW winding in THREE.Shape(x, -z) space
 *  (which corresponds to negative signed area in XZ, guaranteeing outward normals after rotateX(-PI/2)). */
function ensureCCW(raw: readonly P2[]): P2[] {
  const pts: P2[] = []
  for (const [x, z] of raw) {
    const prev = pts[pts.length - 1]
    if (!prev || Math.hypot(x - prev[0], z - prev[1]) > 0.05) pts.push([x, z])
  }
  while (pts.length > 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.05) {
    pts.pop()
  }
  if (pts.length < 3) return pts
  let area2XZ = 0
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i]
    const [x2, z2] = pts[(i + 1) % pts.length]
    area2XZ += x1 * z2 - x2 * z1
  }
  // In Shape(u=x, v=-z), CCW means area2(u,v) > 0 <=> area2XZ < 0.
  if (area2XZ > 0) pts.reverse()
  return pts
}

/** Outward miter-clamped offset of a CCW polygon (XZ space, negative signed area). */
function offsetPolygon(pts: readonly P2[], dist: number): P2[] {
  const n = pts.length
  if (n < 3 || Math.abs(dist) < 1e-6) return pts.map(([x, z]) => [x, z])
  const normals: P2[] = []
  for (let i = 0; i < n; i++) {
    const [ax, az] = pts[i]
    const [bx, bz] = pts[(i + 1) % n]
    const dx = bx - ax, dz = bz - az
    const len = Math.hypot(dx, dz) || 1
    normals.push([-dz / len, dx / len])
  }
  const out: P2[] = []
  for (let i = 0; i < n; i++) {
    const n0 = normals[(i - 1 + n) % n]
    const n1 = normals[i]
    const mx = n0[0] + n1[0]
    const mz = n0[1] + n1[1]
    const mLen = Math.hypot(mx, mz)
    let ox: number, oz: number
    if (mLen < 1e-4) {
      ox = n1[0] * dist
      oz = n1[1] * dist
    } else {
      const bx = mx / mLen, bz = mz / mLen
      const denom = Math.max(0.45, bx * n1[0] + bz * n1[1])
      const scale = Math.min(dist * 1.85, dist / denom)
      ox = bx * scale
      oz = bz * scale
    }
    out.push([pts[i][0] + ox, pts[i][1] + oz])
  }
  return out
}

function extrudePoly(pts: readonly P2[], y0: number, height: number): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  pts.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(x, -z)
    else shape.lineTo(x, -z)
  })
  shape.closePath()
  const g = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false })
  g.rotateX(-Math.PI / 2)
  g.translate(0, y0, 0)
  g.computeVertexNormals()
  return g
}

/** Computes horizontal x-span intervals where `z = mz` cuts through the closed polygon. */
function horizontalSpans(pts: readonly P2[], mz: number): [number, number][] {
  const xs: number[] = []
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i]
    const [x2, z2] = pts[(i + 1) % pts.length]
    if ((z1 <= mz && z2 > mz) || (z2 <= mz && z1 > mz)) {
      const t = (mz - z1) / (z2 - z1)
      xs.push(x1 + t * (x2 - x1))
    }
  }
  xs.sort((a, b) => a - b)
  const spans: [number, number][] = []
  for (let i = 0; i + 1 < xs.length; i += 2) {
    if (xs[i + 1] - xs[i] > 0.35) spans.push([xs[i], xs[i + 1]])
  }
  return spans
}

/** Builds tight footprint colliders: single OBB for near-rectangular buildings, horizontal strip
 *  decomposition for L/U-shaped footprints so courtyards remain 100% open & walkable. */
function polygonColliders(pts: readonly P2[], bbox: BuildingLayout['bbox'], h: number): BoxCollider[] {
  let area2 = 0
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % pts.length]
    area2 += x1 * z2 - x2 * z1
  }
  const polyArea = Math.abs(area2) / 2
  const boxArea = Math.max(1e-3, (bbox.x1 - bbox.x0) * (bbox.z1 - bbox.z0))

  // Simple near-rectangular or rotated quad: orient tightly along its longest edge.
  if (pts.length <= 4 || polyArea / boxArea >= 0.86) {
    let bestLen = 0, ux = 1, uz = 0
    for (let i = 0; i < pts.length; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length]
      const len = Math.hypot(bx - ax, bz - az)
      if (len > bestLen) {
        bestLen = len
        ux = (bx - ax) / len
        uz = (bz - az) / len
      }
    }
    const vx = -uz, vz = ux
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
    for (const [x, z] of pts) {
      const u = x * ux + z * uz
      const v = x * vx + z * vz
      if (u < u0) u0 = u
      if (u > u1) u1 = u
      if (v < v0) v0 = v
      if (v > v1) v1 = v
    }
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2
    const cx = cu * ux + cv * vx
    const cz = cu * uz + cv * vz
    const ry = Math.atan2(-uz, ux)
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry)
    return [{
      p: [cx, h / 2, cz],
      h: [Math.max(0.5, (u1 - u0) / 2 - 0.08), h / 2, Math.max(0.5, (v1 - v0) / 2 - 0.08)],
      q: [q.x, q.y, q.z, q.w],
    }]
  }

  // Concave L/U-shaped buildings: exact horizontal slicing keeps courtyards clear.
  const zVals = [...new Set(pts.map(([, z]) => Math.round(z * 2) / 2))].sort((a, b) => a - b)
  const raw: { x0: number; x1: number; z0: number; z1: number }[] = []
  for (let i = 0; i + 1 < zVals.length; i++) {
    const z0 = zVals[i], z1 = zVals[i + 1]
    if (z1 - z0 < 0.4) continue
    const slices = z1 - z0 > 3.0 ? Math.ceil((z1 - z0) / 2.4) : 1
    for (let s = 0; s < slices; s++) {
      const sz0 = z0 + ((z1 - z0) * s) / slices
      const sz1 = z0 + ((z1 - z0) * (s + 1)) / slices
      const spans = horizontalSpans(pts, (sz0 + sz1) / 2)
      for (const [sx0, sx1] of spans) {
        if (sx1 - sx0 < 0.6) continue
        raw.push({ x0: sx0, x1: sx1, z0: sz0, z1: sz1 })
      }
    }
  }
  // Merge vertically adjacent strips with nearly identical X extents to stay lean.
  const merged: { x0: number; x1: number; z0: number; z1: number }[] = []
  for (const r of raw) {
    const match = merged.find(
      (m) => Math.abs(m.z1 - r.z0) < 0.08 && Math.abs(m.x0 - r.x0) < 0.45 && Math.abs(m.x1 - r.x1) < 0.45,
    )
    if (match) {
      match.z1 = r.z1
      match.x0 = (match.x0 + r.x0) / 2
      match.x1 = (match.x1 + r.x1) / 2
    } else {
      merged.push({ ...r })
    }
  }
  return merged.map((m) => ({
    p: [(m.x0 + m.x1) / 2, h / 2, (m.z0 + m.z1) / 2],
    h: [Math.max(0.3, (m.x1 - m.x0) / 2), h / 2, Math.max(0.25, (m.z1 - m.z0) / 2)],
  }))
}

/** Places crisp dark window mullions, sill, and lintel proud (+0.11 m) along straight facade edges. */
function addWindowMullions(
  b: Batch,
  pts: readonly P2[],
  wy0: number,
  wy1: number,
): void {
  const wh = wy1 - wy0
  const wy = (wy0 + wy1) / 2
  const outDist = 0.11
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i]
    const [bx, bz] = pts[(i + 1) % pts.length]
    const dx = bx - ax, dz = bz - az
    const len = Math.hypot(dx, dz)
    if (len < 2.6) continue
    const nx = -dz / len, nz = dx / len
    const mx = (ax + bx) / 2 + nx * outDist
    const mz = (az + bz) / 2 + nz * outDist
    const ry = Math.atan2(-dz, dx)
    // Continuous recessed-look sill & lintel frames proud of glass (+0.07 m; back face at +0.08 m).
    b.box('paint', [mx, wy0 - 0.04, mz], [len + 0.04, 0.1, 0.06], { rot: [0, ry, 0], color: FRAME_COLOR })
    b.box('paint', [mx, wy1 + 0.04, mz], [len + 0.04, 0.1, 0.06], { rot: [0, ry, 0], color: FRAME_COLOR })
    // Vertical mullions spaced ~2.8 m along the facade (back face at +0.08 m, front at +0.14 m).
    const cols = Math.max(2, Math.floor(len / 2.8))
    for (let k = 1; k < cols; k++) {
      const t = k / cols
      const px = ax + dx * t + nx * outDist
      const pz = az + dz * t + nz * outDist
      b.box('paint', [px, wy, pz], [0.14, wh + 0.08, 0.06], { rot: [0, ry, 0], color: FRAME_COLOR })
    }
  }
}

function addRealShell(b: Batch, bldg: BuildingLayout): void {
  const style = CATEGORY_COLORS[bldg.category] ?? CATEGORY_COLORS.campus
  const h = Math.max(3.6, bldg.heightM)
  const pts = ensureCCW(bldg.polygon as unknown as readonly P2[])
  if (pts.length < 3) return

  // Strictly offset outward layers — ZERO coplanar faces!
  const ptsPlinth = offsetPolygon(pts, 0.15)
  const ptsBaseStripe = offsetPolygon(pts, 0.06)
  const ptsGlass = offsetPolygon(pts, 0.07)
  const ptsSpandrel = offsetPolygon(pts, 0.09)
  const ptsCornice = offsetPolygon(pts, 0.12)
  const ptsParapet = offsetPolygon(pts, 0.18)

  // Grounded foundation plinth reaching -0.20 below y = 0.
  b.geometry('concrete', extrudePoly(ptsPlinth, -0.2, 0.45), [0, 0, 0], { color: '#c8c3b8' })
  // Main stone body (0.00..h).
  b.geometry('stone', extrudePoly(pts, 0, h), [0, 0, 0], { color: style.wall })
  // Base accent stripe (0.25..0.85) proud at +0.06 m.
  b.geometry('paint', extrudePoly(ptsBaseStripe, 0.25, 0.6), [0, 0, 0], { color: style.band })

  // Per-floor glass window bands (+0.07 m), mullions (+0.11 m), and spandrels (+0.09 m).
  const floors = Math.max(1, bldg.floors)
  const fh = h / floors
  for (let f = 0; f < floors; f++) {
    const wy0 = f * fh + 1.0
    const wy1 = Math.min(h - 0.85, (f + 1) * fh - 0.62)
    if (wy1 - wy0 >= 0.75) {
      b.geometry('glass', extrudePoly(ptsGlass, wy0, wy1 - wy0), [0, 0, 0])
      addWindowMullions(b, pts, wy0, wy1)
    }
    if (f > 0 && f * fh < h - 0.9) {
      b.geometry('paint', extrudePoly(ptsSpandrel, f * fh - 0.16, 0.32), [0, 0, 0], { color: style.band })
    }
  }

  // Top cornice fascia (h - 0.70..h) proud at +0.12 m.
  b.geometry('paint', extrudePoly(ptsCornice, h - 0.7, 0.7), [0, 0, 0], { color: style.band })
  // Solid roof parapet cap strictly ABOVE wall top (h + 0.02..h + 0.30) at +0.18 m.
  b.geometry('concrete', extrudePoly(ptsParapet, h + 0.02, 0.28), [0, 0, 0], { color: style.roof })

  // Auto-synced footprint colliders matching the real polygon shape (courtyards open!).
  b.colliders.push(...polygonColliders(pts, bldg.bbox, h))
}

/** Renders the 15 non-enterable primary buildings from `src/data/ssnMapLayout.ts` (ug-mess is replaced by open walk-in HostelMess). */
export function buildOsmCampusShells(b: Batch): void {
  for (const bldg of ALL_LAYOUT_BUILDINGS) {
    if (ENTERABLE_IDS.has(bldg.id) || bldg.id === 'ug-mess') continue
    addRealShell(b, bldg)
  }
}

export const OSM_SIGNS: {
  id: string
  lines: string[]
  p: [number, number, number]
  ry: number
  w: number
  h: number
  bg: string
}[] = [
  { id: 'sign-staff', lines: ['STAFF QUARTERS', 'SSN Residential'], p: [273.1, 12.2, -164.2], ry: Math.PI, w: 7.4, h: 1.5, bg: '#4f647d' },
  { id: 'sign-admin', lines: ['ADMIN BLOCK', 'SSN College of Engineering'], p: [-25.7, 6.2, 5.2], ry: 0, w: 6.8, h: 1.4, bg: '#a5523f' },
  { id: 'sign-cdc', lines: ['SSN CDC', 'Career Development Centre'], p: [23.0, 7.2, -2.4], ry: -Math.PI / 2, w: 6.4, h: 1.3, bg: '#0b3d91' },
  { id: 'sign-cse-annex', lines: ['CSE ANNEXURE', 'Labs & Classrooms'], p: [73.0, 9.5, -24.9], ry: Math.PI, w: 7.4, h: 1.5, bg: '#0b3d91' },
  { id: 'sign-mech-annex', lines: ['MECH LAB & WORKSHOP', 'Academic Annex'], p: [-59.5, 7.6, 9.8], ry: 0, w: 7.8, h: 1.5, bg: '#a5523f' },
  { id: 'sign-gh5', lines: ['GENTS HOSTEL 5', 'South-East Wing'], p: [239.7, 9.2, 84.8], ry: -Math.PI / 2, w: 7.0, h: 1.4, bg: '#b5543e' },
  { id: 'sign-ug-mess', lines: ['UG MESS', 'Hostel Dining Hall'], p: [258.5, 5.2, 123.3], ry: 0, w: 6.2, h: 1.2, bg: '#b5543e' },
  { id: 'sign-pg-mess', lines: ['PG MESS', 'Hostel Dining'], p: [168.4, 5.2, 42.4], ry: Math.PI, w: 5.4, h: 1.1, bg: '#b5543e' },
  { id: 'sign-tea', lines: ['TEA & SNACKS', 'Filter Coffee · Puffs'], p: [214.5, 3.2, 39.9], ry: Math.PI, w: 5.0, h: 1.0, bg: '#c2410c' },
  { id: 'sign-juice', lines: ['JUICE KIOSK', 'Rose Milk · Fresh Lime'], p: [202.5, 3.2, 40.2], ry: Math.PI, w: 5.0, h: 1.0, bg: '#0b3d91' },
  { id: 'sign-store', lines: ['CAMPUS STORE', 'Stationery & Essentials'], p: [229.2, 4.8, 52.5], ry: 0, w: 5.2, h: 1.0, bg: '#155e75' },
]
