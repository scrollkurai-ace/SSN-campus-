/**
 * Whole-elevation generators for the campus's two languages: the academic brick grid with jali and
 * teal glass, and the tall hostel slab. Both work in a local frame: x runs 0..length, y is up,
 * the outer face is z = 0 facing +z, and the wall's thickness goes to -z. Place them with
 * `placeFacade()` or `batch.at()`.
 */
import type { P2, P3 } from '../types'
import type { Batch } from './batch'
import type { MatKey } from './materials'
import { FRAME, doorFrame, plate, railing, subtractRects, windowUnit, type Rect } from './parts'

/** Where the jali sits in a cell; the rest is teal glass. 'open' is an empty frame. */
export type CellKind = 'jaliLeft' | 'jaliRight' | 'jaliTop' | 'jaliBottom' | 'jali' | 'glass' | 'brick' | 'open'

export interface FacadeDoor {
  /** Centre, in metres along the facade. */
  x: number
  /** Default 2.4 (a double door). Keep it at least 1.1. */
  width?: number
  /** Default 2.5. */
  height?: number
}

export interface FacadeOpts {
  length: number
  /** Storeys of the brick grid above the base. */
  floors: number
  /** Default 3.9. */
  floorHeight?: number
  /** Default: whichever count gives bays nearest 3.7 m. */
  bays?: number
  /** Brick at each end. Default 0.9. */
  endPier?: number
  /** Brick between bays. Default 0.42. */
  pier?: number
  /** Wall thickness. Default 0.55. */
  depth?: number
  /** Ground storey below the grid. Default 3.6 m, glazed. 'open' leaves only piers (an undercroft). Height 0 removes it. */
  base?: { height?: number; kind?: 'glazed' | 'brick' | 'stone' | 'open' }
  /** Real gaps in the base storey, wherever you like: piers in the way are cut. */
  doors?: FacadeDoor[]
  /** Changes the jali pattern. */
  seed?: number
  /** Override the cell pattern. `floor` 0 is the lowest grid storey. Return undefined to keep the default. */
  cell?: (bay: number, floor: number) => CellKind | undefined
  /** Grid floors that start with a cream stone band. */
  stoneBands?: number[]
  /** Brick above the last floor. Default 0.8. */
  parapet?: number
  /** Thin projecting grey roof edge. Default true. */
  roofEdge?: boolean
  /** Brick frame standing above the roof over bays [from, to). Default none. */
  roofFrame?: { from?: number; to?: number; height?: number; jali?: boolean }
  /** Inner face of solid parts. Default 'plaster'. */
  inner?: MatKey
  collide?: boolean
}

export interface FacadeCell { bay: number; floor: number; x0: number; x1: number; y0: number; y1: number; kind: CellKind }
export interface FacadeLayout {
  bayWidth: number
  bays: number
  /** Brick piers, ends included. */
  piers: { x0: number; x1: number }[]
  cells: FacadeCell[]
  baseHeight: number
  /** Top of the last grid floor. */
  wallTop: number
  /** Top of the parapet: put the roof slab at or just below wallTop. */
  height: number
  doors: Required<FacadeDoor>[]
}

const VERT: CellKind[] = ['jaliLeft', 'jaliRight']
const HORI: CellKind[] = ['jaliTop', 'jaliBottom']
const pick = (a: number, b: number, s: number) => {
  const t = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453
  return t - Math.floor(t)
}

/** The numbers behind facade(), for lining up floors, interiors and roofs. Draws nothing. */
export function facadeLayout(o: FacadeOpts): FacadeLayout {
  const { length, floors, floorHeight = 3.9, endPier = 0.9, pier = 0.42, seed = 1, parapet = 0.8 } = o
  const bays = Math.max(1, o.bays ?? Math.round((length - 2 * endPier) / 3.7))
  const bayWidth = (length - 2 * endPier - (bays - 1) * pier) / bays
  if (bayWidth < 0.8) throw new Error(`facade: ${bays} bays do not fit in ${length} m`)
  const baseHeight = o.base?.height ?? 3.6
  const start = (i: number) => endPier + i * (bayWidth + pier)
  const piers = Array.from({ length: bays + 1 }, (_, i) => ({
    x0: i === 0 ? 0 : start(i) - pier,
    x1: i === bays ? length : start(i),
  }))
  piers[0].x1 = endPier
  piers[bays].x0 = length - endPier
  const cells: FacadeCell[] = []
  for (let floor = 0; floor < floors; floor++) for (let bay = 0; bay < bays; bay++) {
    const set = (bay + floor + seed) % 2 ? VERT : HORI
    const kind = o.cell?.(bay, floor) ?? set[pick(bay, floor, seed) < 0.5 ? 0 : 1]
    cells.push({ bay, floor, kind, x0: start(bay), x1: start(bay) + bayWidth, y0: baseHeight + floor * floorHeight, y1: baseHeight + (floor + 1) * floorHeight })
  }
  const wallTop = baseHeight + floors * floorHeight
  const doors = (o.doors ?? []).map((d) => ({ x: d.x, width: d.width ?? 2.4, height: Math.min(d.height ?? 2.5, baseHeight - 0.2) }))
  for (const d of doors) {
    if (d.x - d.width / 2 < 0.2 || d.x + d.width / 2 > length - 0.2) throw new Error(`facade: door at ${d.x} m runs off the wall`)
    if (d.height < 2) throw new Error('facade: the base storey is too low for a door')
  }
  return { bayWidth, bays, piers, cells, baseHeight, wallTop, height: wallTop + parapet, doors }
}

/** The academic-block elevation. Returns its layout; `doors` are in local metres (see placeFacade for world positions). */
export function facade(b: Batch, o: FacadeOpts): FacadeLayout {
  const L = facadeLayout(o)
  const { length, floorHeight = 3.9, depth: D = 0.55, inner = 'plaster', collide = true, parapet = 0.8 } = o
  const kind = o.base?.kind ?? 'glazed', H = L.baseHeight
  const doorRects: Rect[] = L.doors.map((d) => ({ x0: d.x - d.width / 2, x1: d.x + d.width / 2, y0: 0, y1: d.height }))
  const solidBase = kind === 'brick' || kind === 'stone'
  const back = { z: inner } as const

  // Piers. Below the base line they are cut where a door passes.
  for (const p of L.piers) {
    b.box('brick', [(p.x0 + p.x1) / 2, (H + L.wallTop) / 2, -D / 2], [p.x1 - p.x0, L.wallTop - H, D], { omit: 'yY', faces: back })
    if (H <= 0 || solidBase) continue
    for (const s of subtractRects({ ...p, y0: 0, y1: H }, doorRects)) {
      b.box('brick', [(s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, -D / 2], [s.x1 - s.x0, s.y1 - s.y0, D], { omit: s.y0 > 0 ? 'Y' : 'yY', faces: back })
    }
  }

  // Base storey between the piers.
  if (H > 0 && solidBase) {
    plate(b, kind === 'stone' ? 'stone' : 'brick', { x0: 0, x1: length, y0: 0, y1: H }, doorRects, D, { back: inner })
  } else if (H > 0 && kind === 'glazed') {
    for (let i = 0; i < L.bays; i++) {
      const bay: Rect = { x0: L.piers[i].x1, x1: L.piers[i + 1].x0, y0: 0, y1: H - 0.25 }
      for (const s of subtractRects(bay, doorRects)) {
        const w = s.x1 - s.x0, cx = (s.x0 + s.x1) / 2, sill = s.y0 > 0 ? 0 : 0.45
        if (w < 0.03) continue
        if (sill) b.box('brick', [cx, sill / 2, -D * 0.45], [w, sill, D * 0.7], { omit: 'xXy', faces: back })
        const h = s.y1 - s.y0 - sill
        if (w > 0.25 && h > 0.25) windowUnit(b, [cx, s.y0 + sill + h / 2, -D * 0.55], w, h, { cols: Math.max(1, Math.round(w / 1.3)), rows: h > 1.8 ? 2 : 1 })
        else b.box('paint', [cx, s.y0 + sill + h / 2, -D * 0.55], [w, h, 0.08], { color: FRAME })
      }
    }
  }
  L.doors.forEach((d) => doorFrame(b, [d.x, 0, -D * 0.55], d.width, d.height, 0.3))

  // Grey slab edges between storeys, then the cells.
  const levels = Array.from({ length: o.floors + 1 }, (_, i) => H + i * floorHeight)
  for (let i = 0; i < L.bays; i++) {
    const x0 = L.piers[i].x1, x1 = L.piers[i + 1].x0, w = x1 - x0, cx = (x0 + x1) / 2
    levels.forEach((y, f) => {
      const stone = o.stoneBands?.includes(f), last = f === o.floors
      const h = stone ? 0.7 : 0.4
      b.box(stone ? 'stone' : 'concrete', [cx, last ? y - 0.1 : y - 0.05, stone ? -D / 2 + 0.03 : -D / 2 - 0.04], [w, h, stone ? D : D - 0.08], { omit: 'xX', color: stone ? undefined : '#8d9297', faces: back })
    })
  }
  for (const c of L.cells) drawCell(b, c, D, inner)

  // Parapet and roof edge.
  if (parapet > 0) {
    b.box('brick', [length / 2, L.wallTop + parapet / 2, -D / 2], [length, parapet, D], { omit: 'y' })
    if (o.roofEdge !== false) b.box('concrete', [length / 2, L.height + 0.06, -D / 2 + 0.12], [length + 0.3, 0.14, D + 0.44], { color: '#83898f' })
  }
  if (o.roofFrame) {
    const { from = 0, to = L.bays, height: fh = 3.2, jali = false } = o.roofFrame
    const y0 = L.height + (o.roofEdge !== false && parapet > 0 ? 0.13 : 0), top = y0 + fh
    for (let i = from; i <= to; i++) {
      const p = L.piers[i]
      b.box('brick', [(p.x0 + p.x1) / 2, (y0 + top) / 2, -D / 2], [p.x1 - p.x0, fh, D], { omit: 'yY' })
      if (i < to && jali) b.jali([(p.x1 + L.piers[i + 1].x0) / 2, y0 + fh * 0.3, -0.08], L.piers[i + 1].x0 - p.x1, fh * 0.6)
    }
    const x0 = L.piers[from].x0, x1 = L.piers[to].x1
    b.box('brick', [(x0 + x1) / 2, top + 0.25, -D / 2], [x1 - x0, 0.5, D])
  }

  if (collide) {
    const add = (r: Rect) => b.collider([(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, -D / 2], [r.x1 - r.x0, r.y1 - r.y0, D])
    if (H > 0) {
      const spans = kind === 'open' ? L.piers : [{ x0: 0, x1: length }]
      for (const s of spans) subtractRects({ ...s, y0: 0, y1: H }, doorRects).forEach(add)
    }
    add({ x0: 0, x1: length, y0: H, y1: L.height })
  }
  return L
}

function drawCell(b: Batch, c: FacadeCell, D: number, inner: MatKey) {
  // Clear of the slab edges above and below.
  const x0 = c.x0, x1 = c.x1, y0 = c.y0 + 0.15, y1 = c.y1 - 0.25, w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  if (c.kind === 'open') return
  if (c.kind === 'brick') {
    b.box('brick', [cx, cy, -D / 2 - 0.05], [w, h, D - 0.1], { omit: 'xXyY', faces: { z: inner } })
    return
  }
  const gz = -D * 0.68, jz = -0.05, half = 0.5
  windowUnit(b, [cx, cy, gz], w, h, { cols: 2, rows: 1 })
  const bar = c.kind === 'jaliTop' ? y1 - h * half : c.kind === 'jaliBottom' ? y0 + h * half : 0
  switch (c.kind) {
    case 'jaliLeft': b.jali([x0 + (w * half) / 2, cy, jz], w * half, h); break
    case 'jaliRight': b.jali([x1 - (w * half) / 2, cy, jz], w * half, h); break
    case 'jaliTop': b.jali([cx, y1 - (h * half) / 2, jz], w, h * half); break
    case 'jaliBottom': b.jali([cx, y0 + (h * half) / 2, jz], w, h * half); break
    case 'jali': b.jali([cx, cy, jz], w, h); break
  }
  // Transom behind a horizontal screen, so the glass reads as a separate ribbon.
  if (bar) b.box('paint', [cx, bar, gz], [w - 0.1, 0.06, 0.07], { color: FRAME, omit: 'xX' })
}

// ---------------------------------------------------------------- hostel

/**
 * Column codes, left to right:
 * `s` plain brick, `w` one wide window, `n` two narrow windows, `a` alternates w and n every two floors,
 * `j` tall jali strip, `g` vertical strip of pale glazing.
 */
export type HostelColumn = 's' | 'w' | 'n' | 'a' | 'j' | 'g'
const COLUMN_WIDTH: Record<HostelColumn, number> = { s: 2.2, w: 3.1, n: 3.1, a: 3.1, j: 1.9, g: 2 }

export interface HostelFacadeOpts {
  length: number
  /** Storeys including the two that form the base. Default 10. */
  floors?: number
  /** Default 3.2. */
  floorHeight?: number
  /** One letter per column (see HostelColumn); widths stretch to fit. Default suits a 45 to 95 m front. */
  pattern?: string
  depth?: number
  /** Entrance openings at ground level. */
  doors?: FacadeDoor[]
  /** Cream stone patches on the two base floors, as [from, to] in metres. Default: either side of the middle. */
  stone?: [number, number][]
  /** Small dark balconies on level 1. Each snaps to the nearest window column. Default: one per stone patch. */
  balconies?: number[]
  /** Flat grey canopy over each door. Default true. */
  canopy?: boolean
  /** Square brick openings above the roof. Height in metres, 0 for none. Default 2.6. */
  roofFrame?: number
  inner?: MatKey
  collide?: boolean
}

export interface HostelLayout {
  columns: { code: HostelColumn; x0: number; x1: number }[]
  /** Window openings only. */
  windows: (Rect & { floor: number })[]
  jali: Rect[]
  stone: [number, number][]
  /** Centres of the balconies. */
  balconies: number[]
  height: number
  doors: Required<FacadeDoor>[]
}

const AUTO_PATTERN = 'saajaajasgajaajaajas'

/** The numbers behind hostelFacade(). Draws nothing. */
export function hostelLayout(o: HostelFacadeOpts): HostelLayout {
  const { length, floors = 10, floorHeight: F = 3.2 } = o
  const codes = [...(o.pattern ?? (length < 45 ? 'saajasgajaas' : AUTO_PATTERN))] as HostelColumn[]
  const bad = codes.find((k) => !(k in COLUMN_WIDTH))
  if (bad) throw new Error(`hostelFacade: unknown column "${bad}"`)
  const total = codes.reduce((t, k) => t + COLUMN_WIDTH[k], 0)
  let x = 0
  const columns = codes.map((code) => {
    const w = (COLUMN_WIDTH[code] * length) / total
    return { code, x0: x, x1: (x += w) }
  })
  const doors = (o.doors ?? []).map((d) => ({ x: d.x, width: d.width ?? 2.4, height: Math.min(d.height ?? 2.4, F - 0.4) }))
  for (const d of doors) if (d.x - d.width / 2 < 0.2 || d.x + d.width / 2 > length - 0.2) throw new Error(`hostelFacade: door at ${d.x} m runs off the wall`)
  const windows: HostelLayout['windows'] = [], jali: Rect[] = []
  const free = (r: Rect) => !doors.some((d) => r.x0 < d.x + d.width / 2 + 0.3 && r.x1 > d.x - d.width / 2 - 0.3 && r.y0 < d.height + 0.3)
  const add = (floor: number, cx: number, w: number) => {
    const r = { floor, x0: cx - w / 2, x1: cx + w / 2, y0: floor * F + 0.8, y1: floor * F + F - 0.55 }
    if (free(r)) windows.push(r)
  }
  for (const c of columns) {
    const cx = (c.x0 + c.x1) / 2, w = c.x1 - c.x0
    if (c.code === 's' || c.code === 'g') continue
    if (c.code === 'j') {
      for (let f = 2; f < floors; f += 2) jali.push({ x0: cx - w * 0.31, x1: cx + w * 0.31, y0: f * F + 0.25, y1: Math.min(floors, f + 2) * F - 0.2 })
      continue
    }
    for (let f = 0; f < floors; f++) {
      const wide = c.code === 'w' || f < 2 || (c.code === 'a' && Math.floor(f / 2) % 2 === 0)
      if (wide) add(f, cx, Math.min(1.5, w * 0.52))
      else for (const s of [-1, 1]) add(f, cx + s * w * 0.22, Math.min(0.66, w * 0.23))
    }
  }
  const mid = length / 2
  const stone = o.stone ?? [[length * 0.24, mid - length * 0.07], [mid + length * 0.07, length * 0.76]]
  const level1 = windows.filter((r) => r.floor === 1)
  const balconies = level1.length ? (o.balconies ?? stone.map(([a, c]) => (a + c) / 2)).map((x) => {
    const at = level1.reduce((best, r) => (Math.abs(r.x0 + r.x1 - 2 * x) < Math.abs(best.x0 + best.x1 - 2 * x) ? r : best))
    // The window there becomes a glazed door.
    at.y0 = F + 0.06
    return (at.x0 + at.x1) / 2
  }) : []
  return { columns, windows, jali, stone, balconies, height: floors * F, doors }
}

/** The tall hostel elevation: windows in pairs of floors, jali strips, pale bands, central glazing and an open roof frame. */
export function hostelFacade(b: Batch, o: HostelFacadeOpts): HostelLayout {
  const L = hostelLayout(o)
  const { length, floors = 10, floorHeight: F = 3.2, depth: D = 0.4, inner = 'plaster', collide = true, canopy = true, roofFrame = 2.6 } = o
  const g = L.columns.filter((c) => c.code === 'g').map((c): Rect => ({ x0: c.x0 + 0.25, x1: c.x1 - 0.25, y0: F + 0.3, y1: L.height - 0.4 }))
  const doors: Rect[] = L.doors.map((d) => ({ x0: d.x - d.width / 2, x1: d.x + d.width / 2, y0: 0, y1: d.height }))
  const base = 2 * F

  const holes: Rect[] = [...L.windows, ...g, ...doors]
  // Two base floors (brick with stone patches) and the brick above are separate plates, so each keeps its own grid small.
  const xs = [0, ...L.stone.flat(), length]
  for (let i = 0; i + 1 < xs.length; i++) {
    const r: Rect = { x0: xs[i], x1: xs[i + 1], y0: 0, y1: base }
    if (r.x1 - r.x0 > 1e-3) plate(b, i % 2 ? 'stone' : 'brick', r, clip(holes, r), D, { back: inner, rim: false })
  }
  for (let f = 2; f < floors; f += 2) {
    const r: Rect = { x0: 0, x1: length, y0: f * F, y1: Math.min(floors, f + 2) * F }
    plate(b, 'brick', r, clip(holes, r), D, { back: inner, rim: false })
    b.box('concrete', [length / 2, f * F, 0.01], [length, 0.16, 0.12], { omit: 'z', color: '#cfcabf' })
  }
  for (const x of [0, length]) b.quad('brick', x ? [[x, 0, 0], [x, 0, -D], [x, L.height, -D], [x, L.height, 0]] : [[x, 0, -D], [x, 0, 0], [x, L.height, 0], [x, L.height, -D]])

  for (const w of L.windows) {
    const cx = (w.x0 + w.x1) / 2, wide = w.x1 - w.x0, sill = L.balconies.includes(cx) && w.floor === 1 ? 0 : 0.42
    if (sill) b.box('concrete', [cx, w.y0 + sill / 2, -D * 0.55], [wide, sill, 0.1], { color: '#a7a9a8', omit: 'xXy' })
    windowUnit(b, [cx, (w.y0 + sill + w.y1) / 2, -D * 0.6], wide, w.y1 - w.y0 - sill, { cols: wide > 0.9 ? 2 : 1 })
  }
  for (const j of L.jali) b.jali([(j.x0 + j.x1) / 2, (j.y0 + j.y1) / 2, 0.06], j.x1 - j.x0, j.y1 - j.y0, { depth: 0.05 })
  for (const r of g) {
    const w = r.x1 - r.x0, cx = (r.x0 + r.x1) / 2, n = Math.max(1, Math.round((r.y1 - r.y0) / (F / 2))), h = (r.y1 - r.y0) / n
    for (let i = 0; i < n; i++) {
      const y = r.y0 + (i + 0.5) * h
      if (i % 2) b.box('paint', [cx, y, -D * 0.5], [w, h, 0.06], { color: '#cfe3df', omit: 'xXyY' })
      else windowUnit(b, [cx, y, -D * 0.5], w, h, { cols: 1 })
    }
  }
  for (const d of L.doors) {
    doorFrame(b, [d.x, 0, -D / 2], d.width, d.height, D)
    if (canopy) {
      b.box('concrete', [d.x, F - 0.05, 1.1], [d.width + 4, 0.28, 2.6], { color: '#7f858b', collide })
      for (const s of [-1, 1]) b.box('concrete', [d.x + s * (d.width / 2 + 1.5), (F - 0.2) / 2, 2.05], [0.35, F - 0.2, 0.35], { color: '#a9aaa8', omit: 'yY', collide })
    }
  }
  for (const x of L.balconies) {
    b.box('concrete', [x, F - 0.02, 0.5], [2.6, 0.16, 1.05], { color: '#5b6066' })
    railing(b, [[x - 1.25, F + 0.06, 0], [x - 1.25, F + 0.06, 0.98], [x + 1.25, F + 0.06, 0.98], [x + 1.25, F + 0.06, 0]], { collide: false, height: 1 })
  }
  if (roofFrame > 0) {
    const y0 = L.height, y1 = y0 + roofFrame + 0.9, n = Math.max(2, Math.round(length / 4.4)), pitch = length / n
    const gaps: Rect[] = []
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * pitch
      // Solid over the ends and over the glazed core, as in the photos.
      if (i === 0 || L.columns.some((c) => c.code === 'g' && c.x0 - 1 < cx && c.x1 + 1 > cx)) continue
      gaps.push({ x0: cx - pitch / 2 + 0.3, x1: cx + pitch / 2 - 0.3, y0: y0 + 0.9, y1: y1 - 0.55 })
    }
    plate(b, 'brick', { x0: 0, x1: length, y0, y1 }, gaps, D)
    b.box('concrete', [length / 2, y0 + 0.45, 0.02], [length, 0.5, 0.05], { omit: 'z', color: '#a7a9a8' })
  }
  if (collide) {
    const add = (r: Rect) => b.collider([(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, -D / 2], [r.x1 - r.x0, r.y1 - r.y0, D])
    subtractRects({ x0: 0, x1: length, y0: 0, y1: F }, doors).forEach(add)
    add({ x0: 0, x1: length, y0: F, y1: L.height + (roofFrame > 0 ? 0.9 : 0) })
  }
  return L
}

const clip = (holes: readonly Rect[], r: Rect): Rect[] =>
  holes
    .map((h) => ({ x0: Math.max(h.x0, r.x0), x1: Math.min(h.x1, r.x1), y0: Math.max(h.y0, r.y0), y1: Math.min(h.y1, r.y1) }))
    .filter((h) => h.x1 - h.x0 > 1e-3 && h.y1 - h.y0 > 1e-3)

/** Where a facade goes: its left end seen from outside is `from`, and it runs to `to`. The outer face is on your right walking from -> to. */
export interface FacadePlacement {
  from: P2
  to: P2
  y?: number
}

/**
 * Builds a facade between two ground points and gives door positions in world space, ready for <Door>.
 * @example placeFacade(b, { from: [0, 10], to: [30, 10] }, (length) => facade(b, { length, floors: 3, doors: [{ x: 15 }] }))
 */
export function placeFacade<T extends { doors: Required<FacadeDoor>[] }>(b: Batch, at: FacadePlacement, build: (length: number) => T): T & { ry: number; worldDoors: { p: P3; ry: number; width: number; height: number }[] } {
  const dx = at.to[0] - at.from[0], dz = at.to[1] - at.from[1], length = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), y = at.y ?? 0
  let out!: T
  b.at([at.from[0], y, at.from[1]], ry, () => (out = build(length)))
  const [ux, uz] = [dx / length, dz / length]
  return { ...out, ry, worldDoors: out.doors.map((d) => ({ p: [at.from[0] + ux * d.x + uz * 0.3, y, at.from[1] + uz * d.x - ux * 0.3], ry, width: d.width, height: d.height })) }
}

