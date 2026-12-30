/** A box collider as the physics engine reports it. */
export interface WallBox {
  p: { x: number; y: number; z: number }
  q: { x: number; y: number; z: number; w: number }
  /** Half extents. */
  h: { x: number; y: number; z: number }
}
type V3 = { x: number; y: number; z: number }

/** Cells along x, y and z. Cells may be longer one way than another: corridors are. */
export const FIELD = { x: 80, y: 20, z: 80 } as const
export const FIELD_BYTES = FIELD.x * FIELD.y * FIELD.z

/**
 * Whether a collider is part of the building. Furniture colliders are loose boxes round shapes that lie inside them,
 * which would then count as buried, and railings hide nothing.
 */
export function isWall({ q, h }: WallBox): boolean {
  if (Math.abs(q.x) > 0.02 || Math.abs(q.z) > 0.02) return false
  const [a, b, c] = [h.x * 2, h.y * 2, h.z * 2].sort((m, n) => m - n)
  if (a < 0.08) return false
  return (a <= 0.45 && b >= 0.4 && b * c > 1.2) || (h.y * 2 >= 2.5 && b < 1.6) || a * b * c > 8
}

/**
 * Writes the distance to one box into the field, keeping the smaller value. 255 stands for `reach` metres or more.
 * Boxes turn about the vertical only.
 */
export function carve(field: Uint8Array, lo: V3, hi: V3, reach: number, { p, q, h }: WallBox): void {
  const sx = (hi.x - lo.x) / FIELD.x, sy = (hi.y - lo.y) / FIELD.y, sz = (hi.z - lo.z) / FIELD.z
  const sin = 2 * (q.w * q.y + q.x * q.z), cos = 1 - 2 * (q.y * q.y + q.x * q.x)
  const ex = Math.abs(cos) * h.x + Math.abs(sin) * h.z + reach, ez = Math.abs(sin) * h.x + Math.abs(cos) * h.z + reach, ey = h.y + reach
  const first = (c: number, e: number, from: number, s: number) => Math.max(0, Math.ceil((c - e - from) / s - 0.5))
  const last = (c: number, e: number, from: number, s: number, n: number) => Math.min(n - 1, Math.floor((c + e - from) / s - 0.5))
  const x0 = first(p.x, ex, lo.x, sx), x1 = last(p.x, ex, lo.x, sx, FIELD.x)
  const y0 = first(p.y, ey, lo.y, sy), y1 = last(p.y, ey, lo.y, sy, FIELD.y)
  const z0 = first(p.z, ez, lo.z, sz), z1 = last(p.z, ez, lo.z, sz, FIELD.z)
  const scale = 255 / reach
  for (let k = z0; k <= z1; k++) {
    const dz = lo.z + (k + 0.5) * sz - p.z
    for (let j = y0; j <= y1; j++) {
      const oy = Math.max(0, Math.abs(lo.y + (j + 0.5) * sy - p.y) - h.y)
      let at = (k * FIELD.y + j) * FIELD.x + x0
      for (let i = x0; i <= x1; i++, at++) {
        const dx = lo.x + (i + 0.5) * sx - p.x
        const ox = Math.max(0, Math.abs(cos * dx - sin * dz) - h.x), oz = Math.max(0, Math.abs(sin * dx + cos * dz) - h.z)
        const d = Math.sqrt(ox * ox + oy * oy + oz * oz) * scale
        if (d < field[at]) field[at] = d
      }
    }
  }
}
