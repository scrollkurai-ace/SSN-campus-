/**
 * Architectural parts. Every function adds geometry (and colliders, unless told not to) to a Batch.
 * All are pure, so they can be unit-tested and called inside `useMemo` or `KitBatch`.
 */
import * as THREE from 'three'
import type { P2, P3 } from '../types'
import type { Batch } from './batch'
import type { MatKey } from './materials'

type Color = THREE.ColorRepresentation

/** Dark window and door frame grey seen all over the campus. */
export const FRAME = '#3a4046'

// ---------------------------------------------------------------- rectangles

export interface Rect { x0: number; x1: number; y0: number; y1: number }

const edges = (lo: number, hi: number, cuts: number[]) =>
  [...new Set([lo, hi, ...cuts.filter((t) => t > lo + 1e-6 && t < hi - 1e-6)].map((t) => Math.round(t * 1e6) / 1e6))].sort((a, b) => a - b)

/**
 * What is left of `outer` after cutting `holes`, as non-overlapping rectangles.
 * `merged` gives few large pieces (colliders); otherwise a full grid with no T-junctions (render faces).
 */
export function subtractRects(outer: Rect, holes: readonly Rect[], merged = true): Rect[] {
  const xs = edges(outer.x0, outer.x1, holes.flatMap((h) => [h.x0, h.x1]))
  const allYs = edges(outer.y0, outer.y1, holes.flatMap((h) => [h.y0, h.y1]))
  const out: Rect[] = []
  let open: Rect[] = []
  for (let i = 0; i + 1 < xs.length; i++) {
    const [x0, x1] = [xs[i], xs[i + 1]], mx = (x0 + x1) / 2
    const here = holes.filter((h) => h.x0 < mx && h.x1 > mx)
    const strip: Rect[] = []
    for (let j = 0; j + 1 < allYs.length; j++) {
      const [y0, y1] = [allYs[j], allYs[j + 1]], my = (y0 + y1) / 2
      if (here.some((h) => h.y0 < my && h.y1 > my)) continue
      const last = strip[strip.length - 1]
      if (merged && last && Math.abs(last.y1 - y0) < 1e-6) last.y1 = y1
      else strip.push({ x0, x1, y0, y1 })
    }
    if (!merged) { out.push(...strip); continue }
    // Join with the strip to the left when the pieces line up exactly.
    const same = strip.length === open.length && strip.every((s, k) => s.y0 === open[k].y0 && s.y1 === open[k].y1)
    if (same) open.forEach((o) => (o.x1 = x1))
    else {
      out.push(...open)
      open = strip
    }
  }
  return merged ? [...out, ...open] : out
}

export interface PanelOpts {
  /** Material of the back (local -z) face; defaults to the front material. `false` leaves the back open. */
  back?: MatKey | false
  /** Material inside the openings. */
  reveal?: MatKey
  color?: Color
  backColor?: Color
  revealColor?: Color
  /** Close the outer edges of the panel. Default true. */
  rim?: boolean
}

/**
 * A flat plate in the local xy plane with rectangular holes: front at z = 0 facing +z, back at z = -depth.
 * The base of walls, slabs and facades. No collider.
 */
export function plate(b: Batch, mat: MatKey, r: Rect, holes: readonly Rect[], depth: number, o: PanelOpts = {}): void {
  const back = o.back ?? mat, backColor = o.backColor ?? (back === mat ? o.color : undefined)
  const reveal = o.reveal ?? mat, revealColor = o.revealColor ?? (reveal === mat ? o.color : undefined)
  const put = (m: MatKey, color: Color | undefined, q: [P3, P3, P3, P3], uv: [number, number][]) => b.quad(m, q, { color, uv })
  for (const s of subtractRects(r, holes, false)) {
    put(mat, o.color, [[s.x0, s.y0, 0], [s.x1, s.y0, 0], [s.x1, s.y1, 0], [s.x0, s.y1, 0]], [[s.x0, s.y0], [s.x1, s.y0], [s.x1, s.y1], [s.x0, s.y1]])
    if (back) put(back, backColor, [[s.x1, s.y0, -depth], [s.x0, s.y0, -depth], [s.x0, s.y1, -depth], [s.x1, s.y1, -depth]], [[-s.x1, s.y0], [-s.x0, s.y0], [-s.x0, s.y1], [-s.x1, s.y1]])
  }
  // Edge strips: `side` +1 faces into the rectangle (holes), -1 faces out of it (outer rim).
  const ring = (e: Rect, side: 1 | -1, m: MatKey, color?: Color) => {
    const vert = (x: number, dir: number) => {
      const [za, zb] = dir > 0 ? [0, -depth] : [-depth, 0]
      put(m, color, [[x, e.y0, za], [x, e.y0, zb], [x, e.y1, zb], [x, e.y1, za]], [[-za * dir, e.y0], [-zb * dir, e.y0], [-zb * dir, e.y1], [-za * dir, e.y1]])
    }
    const horiz = (y: number, dir: number) => {
      const [za, zb] = dir > 0 ? [0, -depth] : [-depth, 0]
      put(m, color, [[e.x0, y, za], [e.x1, y, za], [e.x1, y, zb], [e.x0, y, zb]], [[e.x0, za], [e.x1, za], [e.x1, zb], [e.x0, zb]])
    }
    // A hole that reaches the plate's own edge (a doorway) has no reveal there.
    const inside = (a: number, b2: number) => side < 0 || Math.abs(a - b2) > 1e-6
    if (inside(e.x0, r.x0)) vert(e.x0, side)
    if (inside(e.x1, r.x1)) vert(e.x1, -side)
    if (inside(e.y0, r.y0)) horiz(e.y0, side)
    if (inside(e.y1, r.y1)) horiz(e.y1, -side)
  }
  for (const h of holes) {
    const cl = { x0: Math.max(h.x0, r.x0), x1: Math.min(h.x1, r.x1), y0: Math.max(h.y0, r.y0), y1: Math.min(h.y1, r.y1) }
    if (cl.x1 - cl.x0 > 1e-6 && cl.y1 - cl.y0 > 1e-6) ring(cl, 1, reveal, revealColor)
  }
  if (o.rim !== false) ring(r, -1, mat, o.color)
}

// ---------------------------------------------------------------- walls

export interface Opening {
  /** Distance along the wall from `from` to the opening's centre. */
  at: number
  width: number
  height: number
  /** Height of the bottom edge above the wall's base. 0 (default) makes it walkable. */
  sill?: number
  /**
   * What fills it. 'open' and 'door' are left clear ('door' adds a frame; put a <Door> in it),
   * 'window' is framed teal glass, 'clear' is framed clear glass, 'jali' a pierced screen.
   * Default: 'door' when sill is 0, otherwise 'window'.
   */
  fill?: 'open' | 'door' | 'window' | 'clear' | 'jali'
  /** Panes across and up. Default roughly one per 1.2 m across and one up. */
  cols?: number
  rows?: number
}

export interface WallOpts extends Pick<PanelOpts, 'color'> {
  /** Ends of the wall's centre line. Its outer face is on your right as you walk from -> to. */
  from: P2
  to: P2
  /** Height of the base. Default 0. */
  y?: number
  height: number
  /** Default 0.2. */
  thickness?: number
  material?: MatKey
  /** Inner face. Defaults to `material`. */
  inner?: MatKey
  innerColor?: Color
  openings?: Opening[]
  frameColor?: Color
  /** Default true. Windows are solid, doors and open gaps are not. */
  collide?: boolean
}

export interface WallInfo {
  length: number
  /** Heading that turns local +z to the wall's outer side; give it to <Door ry>. */
  ry: number
  /** World position of each opening's bottom centre, in the order given. */
  openings: { p: P3; width: number; height: number }[]
}

/**
 * A straight wall with doors and windows. Returns where the openings are, ready for <Door>.
 * Doorways have no threshold: let the floor run under the wall.
 */
export function wall(b: Batch, o: WallOpts): WallInfo {
  const { from, to, y = 0, height, thickness = 0.2, material = 'plaster', openings = [], collide = true } = o
  const dx = to[0] - from[0], dz = to[1] - from[1], length = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx)
  const holes: Rect[] = openings.map((h) => ({ x0: h.at - h.width / 2, x1: h.at + h.width / 2, y0: h.sill ?? 0, y1: (h.sill ?? 0) + h.height }))
  const kind = (h: Opening) => h.fill ?? (h.sill ? 'window' : 'door')
  b.at([from[0], y, from[1]], ry, () => {
    b.at([0, 0, thickness / 2], 0, () => {
      plate(b, material, { x0: 0, x1: length, y0: 0, y1: height }, holes, thickness, {
        back: o.inner ?? material, color: o.color, backColor: o.innerColor ?? (o.inner ? undefined : o.color), reveal: o.inner ?? material, revealColor: o.innerColor ?? (o.inner ? undefined : o.color),
      })
    })
    openings.forEach((h, i) => {
      const r = holes[i], cx = h.at, cy = (r.y0 + r.y1) / 2, k = kind(h)
      if (k === 'open') return
      if (k === 'door') doorFrame(b, [cx, r.y0, 0], h.width, h.height, thickness, o.frameColor)
      else if (k === 'jali') b.jali([cx, cy, thickness / 2 - 0.04], h.width, h.height)
      else windowUnit(b, [cx, cy, 0], h.width, h.height, { cols: h.cols, rows: h.rows, clear: k === 'clear', color: o.frameColor })
    })
    if (collide) {
      const gaps = holes.filter((_, i) => kind(openings[i]) === 'open' || kind(openings[i]) === 'door')
      for (const s of subtractRects({ x0: 0, x1: length, y0: 0, y1: height }, gaps)) {
        b.collider([(s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, 0], [s.x1 - s.x0, s.y1 - s.y0, thickness])
      }
    }
  })
  const [ux, uz] = [dx / length, dz / length]
  return {
    length, ry,
    openings: openings.map((h) => ({ p: [from[0] + ux * h.at, y + (h.sill ?? 0), from[1] + uz * h.at], width: h.width, height: h.height })),
  }
}

/** Framed window by centre, in the local xy plane, glass facing +z. */
export function windowUnit(b: Batch, p: P3, w: number, h: number, o: { cols?: number; rows?: number; clear?: boolean; color?: Color; frame?: number } = {}): void {
  const { cols = Math.max(1, Math.round(w / 1.2)), rows = 1, clear = false, color = FRAME, frame: f = 0.05 } = o
  const [x, y, z] = p
  b.pane(clear ? 'clearGlass' : 'glass', [x, y, z], w - f, h - f)
  const bars = () => {
    for (const s of [-1, 1]) {
      b.box('paint', [x + s * (w / 2 - f / 2), y, z], [f, h, 0.08], { color, omit: s < 0 ? 'xyY' : 'XyY' })
      b.box('paint', [x, y + s * (h / 2 - f / 2), z], [w - f * 2, f, 0.08], { color, omit: s < 0 ? 'xXy' : 'xXY' })
    }
    for (let i = 1; i < cols; i++) b.box('paint', [x - w / 2 + (w * i) / cols, y, z], [f * 0.8, h - f * 2, 0.06], { color, omit: 'yY' })
    for (let i = 1; i < rows; i++) b.box('paint', [x, y - h / 2 + (h * i) / rows, z], [w - f * 2, f * 0.8, 0.055], { color, omit: 'xX' })
  }
  // The sun only comes through clear panes; elsewhere the bars sit in the wall's own shadow.
  if (clear) bars()
  else b.quiet(bars)
}

/** Jambs and head only, by floor centre; leaves the full clear width minus 0.1 m. */
export function doorFrame(b: Batch, p: P3, w: number, h: number, depth = 0.2, color: Color = FRAME): void {
  const [x, y, z] = p, f = 0.05, d = depth + 0.03
  for (const s of [-1, 1]) b.box('paint', [x + s * (w / 2 - f / 2), y + h / 2, z], [f, h, d], { color, omit: 'yY' })
  b.box('paint', [x, y + h - f / 2, z], [w - f * 2, f, d], { color, omit: 'xXY' })
}

/** A shut door drawn into the batch, for rooms nobody enters. Solid unless `collide` is false. By floor centre, facing +z. */
export function doorLeaf(b: Batch, p: P3, w = 0.95, h = 2.1, o: { color?: Color; collide?: boolean; glazed?: boolean } = {}): void {
  const { color = '#4a3a30', collide = true, glazed = false } = o
  const [x, y, z] = p
  b.box('paint', [x, y + h / 2, z], [w, h, 0.05], { color, collide, omit: 'y' })
  if (glazed) for (const s of [-1, 1]) b.box('paint', [x + w * 0.22, y + h * 0.68, z + s * 0.027], [w * 0.16, h * 0.36, 0.004], { color: '#8fb0b2' })
  for (const s of [-1, 1]) b.box('chrome', [x - w * 0.4, y + 1, z + s * 0.055], [0.03, 0.16, 0.05])
}

// ---------------------------------------------------------------- slabs and ground

export type Hole =
  /** Rectangle by centre and size. */
  | { x: number; z: number; w: number; d: number }
  /** Ellipse by centre and radii. */
  | { x: number; z: number; rx: number; rz: number }

export interface SlabOpts {
  /** Extents in x and z. */
  x: [number, number]
  z: [number, number]
  /** Height of the walking surface. The slab hangs below it. */
  y: number
  /** Default 0.25. */
  thickness?: number
  material?: MatKey
  color?: Color
  /** Ceiling below. Default 'plaster'. */
  under?: MatKey
  underColor?: Color
  /** Outer edge and hole edges. Default 'concrete'. */
  edge?: MatKey
  holes?: Hole[]
  collide?: boolean
}

const isRect = (h: Hole): h is Extract<Hole, { w: number }> => 'w' in h
const ELLIPSE_ROWS = 14

/** Floor or roof with stair wells and round openings. */
export function slab(b: Batch, o: SlabOpts): void {
  const { x, z, y, thickness: t = 0.25, material = 'granite', under = 'plaster', edge = 'concrete', holes = [], collide = true } = o
  // Drawn as an upright plate laid on its back: local y is -z.
  const outer: Rect = { x0: x[0], x1: x[1], y0: -z[1], y1: -z[0] }
  const rects = holes.filter(isRect).map((h): Rect => ({ x0: h.x - h.w / 2, x1: h.x + h.w / 2, y0: -h.z - h.d / 2, y1: -h.z + h.d / 2 }))
  const ovals = holes.filter((h) => !isRect(h)) as Extract<Hole, { rx: number }>[]
  const box = (h: Extract<Hole, { rx: number }>): Rect => ({ x0: h.x - h.rx, x1: h.x + h.rx, y0: -h.z - h.rz, y1: -h.z + h.rz })
  b.at([0, y, 0], [-Math.PI / 2, 0, 0], () => {
    plate(b, material, outer, [...rects, ...ovals.map(box)], t, { back: under, color: o.color, backColor: o.underColor, reveal: edge, rim: false })
    const e = { x0: outer.x0, x1: outer.x1, y0: outer.y0, y1: outer.y1 }
    b.box(edge, [(e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2, -t / 2], [e.x1 - e.x0, e.y1 - e.y0, t], { omit: 'zZ' })
  })
  // Ovals: fill the corners between each hole's bounding box and its curve.
  for (const h of ovals) ovalCollar(b, h, y, t, material, under, edge, o.color, o.underColor)
  if (!collide) return
  const cut = [...rects, ...ovals.flatMap((h) => ellipseRows(h))]
  for (const s of subtractRects(outer, cut)) b.collider([(s.x0 + s.x1) / 2, y - t / 2, -(s.y0 + s.y1) / 2], [s.x1 - s.x0, t, s.y1 - s.y0])
}

/** An ellipse as stacked rectangles that stay just outside the curve, so no collider juts into the opening. */
function ellipseRows(h: { x: number; z: number; rx: number; rz: number }): Rect[] {
  return Array.from({ length: ELLIPSE_ROWS }, (_, i) => {
    const a = -1 + (2 * i) / ELLIPSE_ROWS, c = -1 + (2 * (i + 1)) / ELLIPSE_ROWS
    const near = a * c < 0 ? 0 : Math.min(Math.abs(a), Math.abs(c))
    const half = h.rx * Math.sqrt(1 - near * near)
    return { x0: h.x - half, x1: h.x + half, y0: -h.z + a * h.rz, y1: -h.z + c * h.rz }
  })
}

function ovalCollar(b: Batch, h: { x: number; z: number; rx: number; rz: number }, y: number, t: number, top: MatKey, under: MatKey, edge: MatKey, color?: Color, underColor?: Color) {
  const N = 48
  const at = (i: number) => {
    const a = (i / N) * Math.PI * 2, cx = Math.cos(a), sz = Math.sin(a), k = 1 / Math.max(Math.abs(cx), Math.abs(sz))
    return { in: [h.x + cx * h.rx, h.z + sz * h.rz] as const, out: [h.x + cx * k * h.rx, h.z + sz * k * h.rz] as const }
  }
  for (let i = 0; i < N; i++) {
    const p = at(i), q = at(i + 1)
    const ring = (yy: number, up: boolean, m: MatKey, col?: Color) => {
      const pts = up ? [p.in, q.in, q.out, p.out] : [p.in, p.out, q.out, q.in]
      b.quad(m, pts.map(([px, pz]) => [px, yy, pz]) as [P3, P3, P3, P3], { color: col, uv: pts.map(([px, pz]) => [px, up ? -pz : pz] as const) })
    }
    ring(y, true, top, color)
    ring(y - t, false, under, underColor)
    b.quad(edge, [[p.in[0], y - t, p.in[1]], [q.in[0], y - t, q.in[1]], [q.in[0], y, q.in[1]], [p.in[0], y, p.in[1]]])
  }
}

/** Flat ground polygon (either winding) with optional polygon holes. UVs are x and -z in metres. No collider. */
export function ground(b: Batch, mat: MatKey, outline: readonly P2[], o: { y?: number; holes?: readonly (readonly P2[])[]; color?: Color } = {}): void {
  const y = o.y ?? 0
  const toV = (ps: readonly P2[], ccw: boolean) => {
    const c = ps.map(([px, pz]) => new THREE.Vector2(px, -pz))
    return THREE.ShapeUtils.isClockWise(c) === ccw ? c.reverse() : c
  }
  const contour = toV(outline, true), holes = (o.holes ?? []).map((h) => toV(h, false))
  const pts = [contour, ...holes].flat()
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, y, -p.y]), 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pts.flatMap(() => [0, 1, 0]), 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, p.y]), 2))
  g.setIndex(THREE.ShapeUtils.triangulateShape(contour, holes).flat())
  b.geometry(mat, g, [0, 0, 0], { uv: 'keep', color: o.color })
}

/** A ribbon along a path with mitred corners: u runs across, v along, so `road` cross-bands and kerbs follow it. No collider. */
export function roadStrip(b: Batch, mat: MatKey, path: readonly P2[], width: number, o: { y?: number; color?: Color; kerb?: boolean } = {}): void {
  const y = o.y ?? 0.02
  const side = path.map((p, i) => {
    const d = (a: P2, c: P2) => new THREE.Vector2(c[0] - a[0], c[1] - a[1]).normalize()
    const a = i > 0 ? d(path[i - 1], p) : d(p, path[i + 1]), c = i + 1 < path.length ? d(p, path[i + 1]) : a
    const t = a.clone().add(c).normalize(), k = Math.min(2, 1 / Math.max(0.3, t.dot(a)))
    return [-t.y * k, t.x * k] as const
  })
  let v = 0
  for (let i = 0; i + 1 < path.length; i++) {
    const [p, q] = [path[i], path[i + 1]], len = Math.hypot(q[0] - p[0], q[1] - p[1])
    const at = (k: 0 | 1, s: number): P3 => {
      const c = k ? q : p, m = side[i + k]
      return [c[0] + m[0] * s, y, c[1] + m[1] * s]
    }
    const h = width / 2
    b.quad(mat, [at(0, h), at(1, h), at(1, -h), at(0, -h)], { color: o.color, uv: [[0, v], [0, v + len], [width, v + len], [width, v]] })
    if (o.kerb) for (const s of [-1, 1]) {
      const a = at(0, s * (h + 0.07)), c = at(1, s * (h + 0.07)), l = Math.hypot(c[0] - a[0], c[2] - a[2])
      b.box('concrete', [(a[0] + c[0]) / 2, y + 0.04, (a[2] + c[2]) / 2], [l, 0.16, 0.14], { rot: [0, Math.atan2(a[2] - c[2], c[0] - a[0]), 0], omit: 'y' })
    }
    v += len
  }
}

// ---------------------------------------------------------------- stairs and railings

export interface StairOpts {
  /** Middle of the bottom step's front edge. */
  p: P3
  /** Heading of the climb: 0 goes towards -z, like every heading in the project. */
  ry?: number
  width: number
  /** Total height to climb. */
  rise: number
  /** Depth of one tread. Default 0.3. */
  tread?: number
  /** Tallest allowed riser. Default 0.17 and never above 0.18. */
  maxRiser?: number
  material?: MatKey
  color?: Color
  /** Fill down to the floor (plinth steps) instead of a sloping soffit. Default: true below 1.2 m rise. */
  solid?: boolean
  /** Which sides get a railing, seen climbing. Default 'both' above 0.7 m of rise, otherwise 'none'. */
  rails?: 'both' | 'left' | 'right' | 'none'
  rail?: RailStyle
  collide?: boolean
}
export interface StairInfo { steps: number; riser: number; tread: number; run: number; top: P3 }

/** Steps, riser and run for a climb; use it to size the stair well before placing anything. */
export function stairPlan(rise: number, tread = 0.3, maxRiser = 0.17): { steps: number; riser: number; tread: number; run: number } {
  const steps = Math.max(1, Math.ceil(rise / Math.min(maxRiser, 0.18) - 1e-6))
  return { steps, riser: rise / steps, tread, run: steps * tread }
}

/**
 * One straight flight. Its collider is a smooth ramp through the middle of each tread, so the capsule walks up
 * without stepping; feet are never more than half a riser off the drawn step. `top` is the arrival edge.
 */
export function stairs(b: Batch, o: StairOpts): StairInfo {
  const { p, ry = 0, width, rise, material = 'granite', color, collide = true } = o
  const s = stairPlan(rise, o.tread, o.maxRiser)
  const solid = o.solid ?? rise <= 1.2
  const rails = o.rails ?? (rise > 0.7 ? 'both' : 'none')
  b.at(p, ry, () => {
    for (let i = 0; i < s.steps; i++) {
      const top = (i + 1) * s.riser, bottom = solid ? 0 : Math.max(0, top - s.riser - 0.16)
      b.box(material, [0, (top + bottom) / 2, -(i + 0.5) * s.tread], [width, top - bottom, s.tread], { color, omit: solid ? (i + 1 < s.steps ? 'yz' : 'y') : '' })
    }
    const line: P3[] = [[0, s.riser, -s.tread / 2], [0, rise, -s.run + s.tread / 2]]
    for (const side of ['left', 'right'] as const) {
      if (rails !== 'both' && rails !== side) continue
      const x = (side === 'left' ? -1 : 1) * (width / 2 - 0.05)
      railing(b, line.map(([, y, z]) => [x, y, z] as P3), { ...o.rail, collide })
    }
    if (collide) stairRamp(b, width, s)
  })
  const cos = Math.cos(ry), sin = Math.sin(ry)
  return { ...s, top: [p[0] - sin * s.run, p[1] + rise, p[2] - cos * s.run] }
}

/** Ramp through mid-treads plus a flat piece under the last half tread. */
function stairRamp(b: Batch, width: number, s: { steps: number; riser: number; tread: number; run: number }) {
  const rise = s.riser * s.steps, T = 0.24, a = Math.atan2(s.riser, s.tread), len = Math.hypot(rise, s.run)
  // Surface runs from (y 0, z +tread/2) to (y rise, z -run + tread/2).
  const cy = rise / 2 - (Math.cos(a) * T) / 2, cz = -s.run / 2 + s.tread / 2 + (Math.sin(a) * -T) / 2
  b.collider([0, cy, cz], [width, T, len], [a, 0, 0])
  b.collider([0, rise - T / 2, -s.run + s.tread / 4], [width, T, s.tread / 2])
}

export interface StairwellOpts extends Pick<StairOpts, 'p' | 'ry' | 'material' | 'color' | 'tread' | 'maxRiser' | 'rail' | 'collide'> {
  /** Clear width of one flight. Default 1.4. */
  width?: number
  floorHeight: number
  /** How many storeys to climb. Default 1. */
  floors?: number
  /** Depth of the half landing. Default 1.5. */
  landing?: number
  gap?: number
}
export interface StairwellInfo {
  /** Size of the well: cut a hole this big in each slab above. */
  width: number
  depth: number
  /** Centre of that hole at ground level. */
  centre: P3
}

/**
 * Dog-leg stair: up along the heading on the right, half landing, back on the left, arriving above the start.
 * `p` is the middle of the front edge. Slab holes should be `width` x `depth` around `centre`.
 */
export function stairwell(b: Batch, o: StairwellOpts): StairwellInfo {
  const { p, ry = 0, width = 1.4, floorHeight, floors = 1, landing = 1.5, gap = 0.12, material = 'granite', collide = true } = o
  const s = stairPlan(floorHeight / 2, o.tread, o.maxRiser)
  const W = width * 2 + gap, D = s.run + landing, x = (width + gap) / 2
  const flight = { width, rise: floorHeight / 2, tread: o.tread, maxRiser: o.maxRiser, material, color: o.color, rail: o.rail, collide, solid: false }
  b.at(p, ry, () => {
    for (let f = 0; f < floors; f++) {
      const y = f * floorHeight
      stairs(b, { ...flight, p: [x, y, 0], rails: 'left' })
      b.box(material, [0, y + floorHeight / 2 - 0.1, -s.run - landing / 2], [W, 0.2, landing], { color: o.color, collide })
      stairs(b, { ...flight, p: [-x, y + floorHeight / 2, -s.run], ry: Math.PI, rails: 'left' })
    }
    // Guard the open side of the well on the top floor.
    railing(b, [[gap / 2, floors * floorHeight, 0], [W / 2, floors * floorHeight, 0]], { ...o.rail, collide })
  })
  const cos = Math.cos(ry), sin = Math.sin(ry)
  return { width: W, depth: D, centre: [p[0] - (sin * D) / 2, p[1], p[2] - (cos * D) / 2] }
}

export interface CurvedStairOpts {
  /** Centre of the arc at floor level. */
  centre: P3
  /** Radius to the middle of the tread. */
  radius: number
  width: number
  rise: number
  /** Start angle and sweep in radians; angle 0 is +x and grows towards +z. */
  start: number
  sweep: number
  material?: MatKey
  color?: Color
  /** Draw hanging rods up to this height (the slab above). */
  rodsTo?: number
  collide?: boolean
}

/** Curved open-tread stair with plate stringers, like the library's dark red one. */
export function curvedStairs(b: Batch, o: CurvedStairOpts): { steps: number; riser: number } {
  const { centre, radius, width, rise, start, sweep, material = 'paint', color = '#7a2426', collide = true } = o
  const { steps, riser } = stairPlan(rise)
  const da = sweep / steps, dir = Math.sign(sweep)
  const at = (a: number, r: number, y: number): P3 => [Math.cos(a) * r, y, Math.sin(a) * r]
  b.at(centre, 0, () => {
    for (let i = 0; i < steps; i++) {
      const a = start + (i + 0.5) * da, y = (i + 1) * riser, chord = 2 * radius * Math.sin(Math.abs(da) / 2)
      b.box(material, at(a, radius, y - 0.03), [width, 0.06, chord + 0.05], { rot: [0, -a, 0], color })
    }
    const seg = Math.max(6, Math.ceil(steps / 2))
    for (const side of [-1, 1]) {
      const r = radius + (side * width) / 2
      const pts = Array.from({ length: seg + 1 }, (_, i) => at(start + (sweep * i) / seg, r, riser / 2 + (rise * i) / seg))
      for (let i = 0; i < seg; i++) beam(b, material, [pts[i][0], pts[i][1] - 0.1, pts[i][2]], [pts[i + 1][0], pts[i + 1][1] - 0.1, pts[i + 1][2]], 0.05, 0.32, { color })
      railing(b, pts, { color: '#2b2d30', collide, bars: 0.35 })
      if (o.rodsTo !== undefined) for (let i = 2; i < seg; i += 2) b.tube('steel', pts[i], [pts[i][0], o.rodsTo, pts[i][2]], 0.012, { seg: 5 })
    }
    if (!collide) return
    // Overlapping short ramps follow the curve closely enough for a 0.3 m capsule.
    const slope = Math.atan2(riser, radius * Math.abs(da)), T = 0.16
    for (let i = 0; i < steps; i++) {
      const a = start + i * da + da / 2, chord = (radius + width / 2) * Math.abs(da) * 1.15
      const y = (i + 0.5) * riser + riser / 2 - (Math.cos(slope) * T) / 2
      b.at(at(a, radius, y), -a + (dir > 0 ? Math.PI : 0), () => b.collider([0, 0, 0], [width, T, chord / Math.cos(slope)], [slope, 0, 0]))
    }
  })
  return { steps, riser }
}

/** Rectangular bar between two points, kept upright: `w` sideways, `h` tall. */
export function beam(b: Batch, mat: MatKey, a: P3, c: P3, w: number, h: number, o: { color?: Color; collide?: boolean } = {}): void {
  const d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), len = d.length()
  const ry = Math.atan2(-d.z, d.x), rz = Math.asin(THREE.MathUtils.clamp(d.y / len, -1, 1))
  b.at([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], ry, () => b.box(mat, [0, 0, 0], [len, h, w], { rot: [0, 0, rz], ...o }))
}

export interface RailStyle {
  /** Default 1.05. */
  height?: number
  /** 'bars' (default), 'cable' (horizontal lines) or 'glass'. */
  style?: 'bars' | 'cable' | 'glass'
  /** Spacing of upright bars. Default 0.14. */
  bars?: number
  /** Posts and infill. */
  color?: Color
  /** Handrail; the mess stair uses red. Defaults to `color`. */
  handrail?: Color
}

/** Railing along a path of floor points; slopes follow stairs. Its collider is one thin wall per segment. */
export function railing(b: Batch, path: readonly P3[], o: RailStyle & { collide?: boolean } = {}): void {
  const { height: h = 1.05, style = 'bars', bars = 0.14, color = FRAME, handrail = color, collide = true } = o
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i], c = path[i + 1]
    const flat = Math.hypot(c[0] - a[0], c[2] - a[2])
    if (flat < 1e-3) continue
    const at = (t: number, up: number): P3 => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t + up, a[2] + (c[2] - a[2]) * t]
    beam(b, 'paint', at(0, h), at(1, h), 0.05, 0.05, { color: handrail })
    const posts = Math.max(1, Math.round(flat / 1.5))
    for (let k = i === 0 ? 0 : 1; k <= posts; k++) b.box('paint', at(k / posts, h / 2), [0.045, h, 0.045], { color, omit: 'yY' })
    if (style === 'glass') {
      const [p, q, r, s] = [at(0, 0.1), at(1, 0.1), at(1, h - 0.08), at(0, h - 0.08)]
      b.quad('clearGlass', [p, q, r, s])
    } else {
      beam(b, 'paint', at(0, 0.1), at(1, 0.1), 0.03, 0.03, { color })
      if (style === 'cable') for (let k = 1; k < 6; k++) beam(b, 'paint', at(0, 0.1 + (k * (h - 0.1)) / 6), at(1, 0.1 + (k * (h - 0.1)) / 6), 0.012, 0.012, { color })
      else {
        const n = Math.max(1, Math.round(flat / bars))
        for (let k = 1; k < n; k++) b.box('paint', at(k / n, (h + 0.1) / 2), [0.014, h - 0.1, 0.014], { color, omit: 'yY' })
      }
    }
    if (collide) {
      const slope = Math.atan2(c[1] - a[1], flat)
      const m = at(0.5, h / 2)
      b.at(m, Math.atan2(-(c[2] - a[2]), c[0] - a[0]), () => b.collider([0, 0, 0], [flat / Math.cos(slope), h * Math.cos(slope), 0.06], [0, 0, slope]))
    }
  }
}

// ---------------------------------------------------------------- columns, ceilings, hedges

/** Column by base centre. `size` is the diameter or side. */
export function column(b: Batch, p: P3, height: number, size = 0.45, o: { shape?: 'round' | 'square'; material?: MatKey; color?: Color; collide?: boolean } = {}): void {
  const { shape = 'square', material = 'concrete', color, collide = true } = o
  if (shape === 'square') b.box(material, [p[0], p[1] + height / 2, p[2]], [size, height, size], { color, collide, omit: 'yY' })
  else {
    b.tube(material, p, [p[0], p[1] + height, p[2]], size / 2, { seg: 20, color })
    // Slightly inside the circle's corners so nobody bumps into thin air.
    if (collide) b.collider([p[0], p[1] + height / 2, p[2]], [size * 0.86, height, size * 0.86])
  }
}

/** Hanging acoustic baffles like the mess ceiling: tilted boards in grey, white and orange over a w x d area centred on `p`. */
export function ceilingBaffles(b: Batch, p: P3, w: number, d: number, o: { seed?: number; colors?: Color[]; spacing?: number } = {}): void {
  const { colors = ['#4b4e52', '#4b4e52', '#8d9095', '#c9cacb', '#e8762a'], spacing = 0.75 } = o
  let s = (o.seed ?? 1) * 7919
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
  r()
  for (let z = -d / 2 + spacing / 2; z < d / 2; z += spacing) {
    let x = -w / 2
    while (x < w / 2 - 0.6) {
      const len = Math.min(1.2 + r() * 1.6, w / 2 - x)
      b.box('fabric', [p[0] + x + len / 2, p[1] - 0.05 - r() * 0.3, p[2] + z], [len - 0.06, 0.32, 0.04], { rot: [0.5, 0, 0], color: colors[Math.floor(r() * colors.length)] })
      x += len + (r() < 0.25 ? 0.5 : 0)
    }
  }
}

/** Clipped hedge along a path, by ground line. Pass `flowers` for blossom flecks (yellow, white). */
export function hedge(b: Batch, path: readonly P2[], o: { width?: number; height?: number; y?: number; flowers?: Color; color?: Color; collide?: boolean } = {}): void {
  const { width: w = 0.8, height: h = 0.9, y = 0, collide = true } = o
  for (let i = 0; i + 1 < path.length; i++) {
    const [p, q] = [path[i], path[i + 1]], len = Math.hypot(q[0] - p[0], q[1] - p[1]) + w * 0.6
    const nx = Math.max(1, Math.round(len / 0.7))
    const g = new THREE.BoxGeometry(len, h, w, nx, 2, 2)
    const pos = g.getAttribute('position')
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), yy = pos.getY(k), z = pos.getZ(k)
      const j = Math.sin(x * 5.1 + i) * Math.cos(z * 6.3 + yy * 4.7) * 0.07
      const round = yy > h * 0.4 ? 0.88 : 1
      pos.setXYZ(k, x + j * 0.5, yy + (yy > -h * 0.4 ? j : 0), z * round + j)
    }
    g.computeVertexNormals()
    const at: P3 = [(p[0] + q[0]) / 2, y + h / 2, (p[1] + q[1]) / 2], ry = Math.atan2(p[1] - q[1], q[0] - p[0])
    b.geometry('hedge', g, at, { rot: [0, ry, 0], color: o.color })
    if (o.flowers !== undefined) b.at(at, ry, () => {
      for (let k = 0; k < len * 9; k++) {
        const a = Math.sin(k * 12.9898 + i) * 43758.5453, f = a - Math.floor(a), e = Math.sin(k * 78.233) * 12543.123, u = e - Math.floor(e)
        const top = k % 2 === 0, s = 0.05 + f * 0.05
        const c: P3 = top ? [(f - 0.5) * len, h / 2 + 0.05, (u - 0.5) * w * 0.8] : [(f - 0.5) * len, (u - 0.35) * h * 0.9, (k % 4 === 1 ? 1 : -1) * (w / 2 + 0.03)]
        b.box('paint', c, [s, s, s], { rot: [f * 3, u * 3, 0], color: o.flowers, omit: 'y' })
      }
    })
    if (collide) b.at(at, ry, () => b.collider([0, 0, 0], [len, h, w]))
  }
}

// ---------------------------------------------------------------- sports courts

export type CourtKind = 'basketball' | 'tennis' | 'volleyball' | 'badminton' | 'football'
interface CourtSpec { l: number; w: number; margin: [end: number, side: number]; inner: Color; outer: Color; line: number; mat: MatKey }

/** Official playing sizes in metres (football is the campus's 9-a-side 80 x 50). Length runs along local x. */
export const COURTS: Record<CourtKind, CourtSpec> = {
  basketball: { l: 28, w: 15, margin: [2, 2], inner: '#5d8a72', outer: '#a8586b', line: 0.05, mat: 'acrylic' },
  tennis: { l: 23.77, w: 10.97, margin: [5.5, 3.2], inner: '#6f97a8', outer: '#a8586b', line: 0.05, mat: 'acrylic' },
  volleyball: { l: 18, w: 9, margin: [3, 3], inner: '#c98a4e', outer: '#5d8a72', line: 0.05, mat: 'acrylic' },
  badminton: { l: 13.4, w: 6.1, margin: [1.2, 1], inner: '#e3cda4', outer: '#d2b98e', line: 0.04, mat: 'timber' },
  football: { l: 80, w: 50, margin: [3, 3], inner: '#ffffff', outer: '#ffffff', line: 0.1, mat: 'grass' },
}

/** Playing surface with regulation lines, centred on `p`. Returns the full size including margins. No nets, posts or collider. */
export function court(b: Batch, kind: CourtKind, p: P3, ry = 0, o: { inner?: Color; outer?: Color; margin?: [number, number] } = {}): { length: number; width: number } {
  const s = COURTS[kind], [me, ms] = o.margin ?? s.margin, L = s.l / 2, W = s.w / 2, t = s.line, up = 0.006
  const flat = (mat: MatKey, x0: number, x1: number, z0: number, z1: number, y: number, color?: Color) =>
    b.quad(mat, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], { color, uv: [[x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]] })
  const lx = (x: number, z0: number, z1: number) => flat('line', x - t / 2, x + t / 2, z0 - t / 2, z1 + t / 2, up)
  const lz = (z: number, x0: number, x1: number) => flat('line', x0, x1, z - t / 2, z + t / 2, up)
  const arc = (cx: number, cz: number, r: number, a0: number, a1: number) => {
    const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) * 8))
    const at = (i: number, rr: number): P3 => {
      const a = a0 + ((a1 - a0) * i) / n
      return [cx + Math.cos(a) * rr, up, cz + Math.sin(a) * rr]
    }
    for (let i = 0; i < n; i++) b.quad('line', [at(i, r - t / 2), at(i + 1, r - t / 2), at(i + 1, r + t / 2), at(i, r + t / 2)])
  }
  b.at(p, ry, () => {
    const inner = o.inner ?? s.inner, outer = o.outer ?? s.outer
    flat(s.mat, -L, L, -W, W, 0, inner)
    flat(s.mat, -L - me, L + me, -W - ms, -W, 0, outer)
    flat(s.mat, -L - me, L + me, W, W + ms, 0, outer)
    flat(s.mat, -L - me, -L, -W, W, 0, outer)
    flat(s.mat, L, L + me, -W, W, 0, outer)
    for (const e of [-1, 1]) {
      lx(e * (L - t / 2), -W, W)
      lz(e * (W - t / 2), -L, L)
    }
    const H = Math.PI / 2
    if (kind === 'tennis') {
      for (const e of [-1, 1]) {
        lz(e * 4.115, -L, L)
        lx(e * 6.4, -4.115, 4.115)
        lz(0, Math.min(e * L, e * (L - 0.1)), Math.max(e * L, e * (L - 0.1)))
      }
      lz(0, -6.4, 6.4)
    } else if (kind === 'badminton') {
      for (const e of [-1, 1]) {
        lz(e * 2.59, -L, L)
        lx(e * 1.98, -W, W)
        lx(e * (L - 0.76), -W, W)
        lz(0, Math.min(e * L, e * 1.98), Math.max(e * L, e * 1.98))
      }
    } else if (kind === 'volleyball') {
      lx(0, -W, W)
      for (const e of [-1, 1]) lx(e * 3, -W, W)
    } else if (kind === 'basketball') {
      lx(0, -W, W)
      arc(0, 0, 1.8, 0, Math.PI * 2)
      for (const e of [-1, 1]) {
        const hoop = e * (L - 1.575), ft = e * (L - 5.8), toward = e > 0 ? Math.PI : 0
        lx(ft, -2.45, 2.45)
        for (const k of [-1, 1]) {
          lz(k * 2.45, Math.min(ft, e * L), Math.max(ft, e * L))
          const straight = e * (L - 2.99)
          lz(k * 6.6, Math.min(straight, e * L), Math.max(straight, e * L))
        }
        arc(ft, 0, 1.8, toward - H, toward + H)
        const a = Math.asin(6.6 / 6.75)
        arc(hoop, 0, 6.75, toward - a, toward + a)
        arc(hoop, 0, 1.25, toward - H, toward + H)
      }
    } else {
      lx(0, -W, W)
      arc(0, 0, 7, 0, Math.PI * 2)
      for (const e of [-1, 1]) {
        const box = e * (L - 12), goal = e * (L - 4.5)
        for (const [x, half] of [[box, 13], [goal, 6]] as const) {
          lx(x, -half, half)
          for (const k of [-1, 1]) lz(k * half, Math.min(x, e * L), Math.max(x, e * L))
        }
        for (const k of [-1, 1]) {
          const from = e > 0 ? (k > 0 ? Math.PI : H) : (k > 0 ? -H : 0)
          arc(e * L, k * W, 1, from, from + H)
        }
      }
    }
  })
  return { length: s.l + me * 2, width: s.w + ms * 2 }
}
