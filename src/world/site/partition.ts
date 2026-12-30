import type { P2 } from '../../types'

/**
 * One flat ground made of many overlapping shapes. `partition` cuts them into pieces that never overlap and leave no
 * gap: whatever is listed last wins. That keeps far-away paving from flickering, which stacked layers would do.
 */
export interface Layer {
  /** Any simple polygon, either winding. */
  poly: readonly P2[]
  /** Kit material key, or 'wheat'. */
  mat: string
  color?: string | readonly [number, number, number]
  /** Height of the surface. Default 0. */
  y?: number
  /** 'soft' lawn and soil get a kerb where they meet 'hard' paving. 'far' is outside the wall and 'none' is a hole. */
  kind: 'soft' | 'hard' | 'far' | 'none'
  /** Texture position in metres. Default x and -z. */
  uv?: (x: number, z: number) => readonly [number, number]
  /** Paving with no kerb around it. */
  flush?: boolean
}
/** A trapezoid between two levels of z. */
export interface Cell { layer: Layer; z0: number; z1: number; a0: number; b0: number; a1: number; b1: number }
/** Where two layers meet, from `a` to `b`. `left` lies west of a border that runs in z, north of one that runs in x. */
export interface Border { a: P2; b: P2; left: Layer; right: Layer }

interface Edge { z0: number; z1: number; x0: number; k: number; lo: number; hi: number; layer: number }
interface Span { layer: number; from: Edge; to: Edge; cell: Cell }
const at = (e: Edge, z: number) => Math.min(e.hi, Math.max(e.lo, e.x0 + (z - e.z0) * e.k))

export function partition(layers: readonly Layer[]): { cells: Cell[]; borders: Border[] } {
  const edges: Edge[] = [], cuts: number[] = []
  layers.forEach((l, layer) => l.poly.forEach((p, i) => {
    const q = l.poly[(i + 1) % l.poly.length], [t, b] = p[1] <= q[1] ? [p, q] : [q, p]
    cuts.push(p[1])
    if (b[1] - t[1] > 1e-7) edges.push({ z0: t[1], z1: b[1], x0: t[0], k: (b[0] - t[0]) / (b[1] - t[1]), lo: Math.min(t[0], b[0]), hi: Math.max(t[0], b[0]), layer })
  }))
  edges.sort((p, q) => p.z0 - q.z0)
  for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length && edges[j].z0 < edges[i].z1; j++) {
    const p = edges[i], q = edges[j], dk = p.k - q.k
    if (p.lo > q.hi || q.lo > p.hi || Math.abs(dk) < 1e-9) continue
    const z = (q.x0 - p.x0 + p.k * p.z0 - q.k * q.z0) / dk
    if (z > q.z0 && z < Math.min(p.z1, q.z1)) cuts.push(z)
  }
  cuts.sort((p, q) => p - q)
  const zs = cuts.filter((z, i) => i === 0 || z - cuts[i - 1] > 1e-6)

  const cells: Cell[] = [], borders: Border[] = []
  const meet = (a: P2, b: P2, left: number, right: number) => borders.push({ a, b, left: layers[left], right: layers[right] })
  let active: Edge[] = [], next = 0, above: Span[] = []
  let sides = new Map<Edge, { left: number; right: number; border: Border }>()
  for (let s = 0; s + 1 < zs.length; s++) {
    const z0 = zs[s], z1 = zs[s + 1], mid = (z0 + z1) / 2
    active = active.filter((e) => e.z1 > mid)
    while (next < edges.length && edges[next].z0 < mid) {
      if (edges[next].z1 > mid) active.push(edges[next])
      next++
    }
    active.sort((p, q) => at(p, mid) - at(q, mid))
    // Walk west to east, toggling shapes on and off; the highest one that is on shows.
    const on = new Set<number>(), spans: { layer: number; from: Edge; to: Edge }[] = []
    let top = -1, from: Edge | null = null
    for (const e of active) {
      if (!on.delete(e.layer)) on.add(e.layer)
      let t = -1
      for (const l of on) if (l > t) t = l
      if (t === top) continue
      if (top >= 0 && from && at(e, mid) - at(from, mid) > 1e-6) spans.push({ layer: top, from, to: e })
      top = t
      from = e
    }
    const row: Span[] = spans.map((w) => {
      const same = above.find((u) => u.layer === w.layer && u.from === w.from && u.to === w.to)
      if (same) {
        Object.assign(same.cell, { z1, a1: at(w.from, z1), b1: at(w.to, z1) })
        return same
      }
      const cell: Cell = { layer: layers[w.layer], z0, z1, a0: at(w.from, z0), b0: at(w.to, z0), a1: at(w.from, z1), b1: at(w.to, z1) }
      cells.push(cell)
      return { ...w, cell }
    })
    const seen: typeof sides = new Map()
    for (let i = 0; i + 1 < row.length; i++) {
      const e = row[i].to, left = row[i].layer, right = row[i + 1].layer, old = sides.get(e)
      if (old && old.left === left && old.right === right) {
        old.border.b = [at(e, z1), z1]
        seen.set(e, old)
      } else {
        meet([at(e, z0), z0], [at(e, z1), z1], left, right)
        seen.set(e, { left, right, border: borders[borders.length - 1] })
      }
    }
    sides = seen
    // Level borders between this strip and the one above.
    let i = 0, j = 0, run: Border | null = null
    while (i < above.length && j < row.length) {
      const u = above[i], w = row[j]
      const a = Math.max(at(u.from, z0), at(w.from, z0)), end = Math.min(at(u.to, z0), at(w.to, z0))
      if (u.layer !== w.layer && end - a > 1e-4) {
        if (run && run.left === layers[u.layer] && run.right === layers[w.layer] && Math.abs(run.b[0] - a) < 1e-3) run.b = [end, z0]
        else {
          meet([a, z0], [end, z0], u.layer, w.layer)
          run = borders[borders.length - 1]
        }
      } else if (end - a > 1e-4) run = null
      if (at(u.to, z0) <= at(w.to, z0)) i++
      else j++
    }
    above = row
  }
  return { cells, borders }
}

const cellArea = (c: Cell) => ((c.b0 - c.a0 + c.b1 - c.a1) / 2) * (c.z1 - c.z0)
export const area = (cells: readonly Cell[]) => cells.reduce((t, c) => t + cellArea(c), 0)

/** Rounds a polyline's corners. Ends stay put; `closed` rounds every corner of a polygon. */
export function smooth(path: readonly P2[], times = 2, closed = false): P2[] {
  let p = [...path]
  for (let t = 0; t < times; t++) {
    const out: P2[] = [], n = closed ? p.length : p.length - 1
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % p.length], d = Math.hypot(b[0] - a[0], b[1] - a[1])
      // Long straights keep their length: only the last few metres bend.
      const k = Math.min(0.25, 5 / 2 ** t / d), mix = (f: number): P2 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
      if (closed || i > 0) out.push(mix(k))
      else out.push(a)
      if (closed || i + 1 < n) out.push(mix(1 - k))
      else out.push(b)
    }
    p = out
  }
  return p
}

/** Left and right edge points of a ribbon, mitred. */
export function rails(path: readonly P2[], width: number): { left: P2[]; right: P2[] } {
  const left: P2[] = [], right: P2[] = [], h = width / 2
  path.forEach((p, i) => {
    const dir = (a: P2, b: P2): P2 => {
      const d = Math.hypot(b[0] - a[0], b[1] - a[1])
      return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]
    }
    const a = i > 0 ? dir(path[i - 1], p) : dir(p, path[1]), c = i + 1 < path.length ? dir(p, path[i + 1]) : a
    const tx = a[0] + c[0], tz = a[1] + c[1], l = Math.hypot(tx, tz), k = h / Math.max(0.35, (tx * a[0] + tz * a[1]) / l) / l
    left.push([p[0] + tz * k, p[1] - tx * k])
    right.push([p[0] - tz * k, p[1] + tx * k])
  })
  return { left, right }
}

/** A road as one piece per bend, its texture running along it: u across, v along. */
export function ribbon(path: readonly P2[], width: number, o: Omit<Layer, 'poly' | 'uv'>): Layer[] {
  const { left, right } = rails(path, width)
  let v = 0
  return path.slice(1).map((q, i) => {
    const p = path[i], len = Math.hypot(q[0] - p[0], q[1] - p[1]), dx = (q[0] - p[0]) / len, dz = (q[1] - p[1]) / len, v0 = v
    v += len
    return {
      ...o, poly: [left[i], left[i + 1], right[i + 1], right[i]],
      uv: (x: number, z: number) => [(x - p[0]) * -dz + (z - p[1]) * dx + width / 2, v0 + (x - p[0]) * dx + (z - p[1]) * dz] as const,
    }
  })
}
