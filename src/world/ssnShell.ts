import { Batch, slab, wall, type Opening } from '../kit'
import type { P2, P3 } from '../types'
import { BASE, WALL, floorY, type Building, type DoorSpec, type Side } from './buildings'

export const SSN_BLUE = '#0b3d91'
export const SSN_DEEP = '#072863'
export const CREAM = '#f2ece0'
export const GOLD = '#d99b26'
export const TERRACOTTA = '#a5523f'
export const SLATE = '#364152'

export interface ShellStyle {
  wallColor?: string
  accentColor?: string
  trimColor?: string
  portico?: boolean
  fins?: boolean
  hipCap?: boolean
  sign?: { lines: string[]; side: Side; width: number; height: number; y?: number; bg?: string; color?: string }
}

/**
 * Maps a building's outer wall rectangle + `DoorSpec`/`Glazing` entries to `wall()` segments.
 * Inset by `WALL / 2` so outer faces sit exactly on `b.rect` (matching `world.contract.test.ts`).
 * Every facade layer is strictly stepped outward from `half` with zero coplanar overlap.
 */
export function buildShell(b: Building, batch: Batch, style: ShellStyle = {}): { doors: { spec: DoorSpec; ry: number }[] } {
  const {
    wallColor = CREAM,
    accentColor = SSN_BLUE,
    trimColor = GOLD,
    portico = true,
    fins = true,
    hipCap = false,
  } = style

  const { x0, x1, z0, z1 } = b.rect
  const cx = (x0 + x1) / 2
  const cz = (z0 + z1) / 2
  const bw = x1 - x0
  const bd = z1 - z0
  const H = b.height
  const half = WALL / 2
  const isHostel = b.id === 'gents-hostel' || b.id === 'ladies-hostel'

  const sides: { side: Side; from: P2; to: P2; len: number; ry: number; along: (p: number) => number }[] = [
    { side: 's', from: [x0, z1 - half], to: [x1, z1 - half], len: bw, ry: 0, along: (x) => x - x0 },
    { side: 'e', from: [x1 - half, z1], to: [x1 - half, z0], len: bd, ry: Math.PI / 2, along: (z) => z1 - z },
    { side: 'n', from: [x1, z0 + half], to: [x0, z0 + half], len: bw, ry: Math.PI, along: (x) => x1 - x },
    { side: 'w', from: [x0 + half, z0], to: [x0 + half, z1], len: bd, ry: -Math.PI / 2, along: (z) => z - z0 },
  ]

  const doorList: { spec: DoorSpec; ry: number }[] = []

  // Grounded concrete foundation plinth extending to y = -0.22 m, +0.18 m wider than footprint.
  slab(batch, {
    x: [x0 - 0.18, x1 + 0.18],
    z: [z0 - 0.18, z1 + 0.18],
    y: BASE,
    thickness: BASE + 0.22,
    material: 'concrete',
    color: '#c8c3b8',
  })

  for (const s of sides) {
    const openings: Opening[] = []
    for (const d of b.doors.filter((dd) => dd.side === s.side)) {
      const coord = s.side === 'e' || s.side === 'w' ? d.p[2] : d.p[0]
      openings.push({
        at: s.along(coord),
        width: d.width,
        height: d.height,
        sill: Math.max(0, d.p[1] - BASE),
        fill: 'door',
      })
      doorList.push({ spec: d, ry: s.ry })
    }
    for (const g of b.glazing.filter((gg) => gg.side === s.side)) {
      const mid = (g.from + g.to) / 2
      const w = g.to - g.from
      const h = g.y1 - g.y0
      openings.push({
        at: s.along(mid),
        width: w,
        height: h,
        sill: Math.max(0.1, g.y0 - BASE),
        fill: 'clear',
        cols: Math.max(2, Math.round(w / 2.2)),
        rows: Math.max(1, Math.round(h / 2.4)),
      })
    }

    wall(batch, {
      from: s.from,
      to: s.to,
      y: BASE,
      height: H - BASE,
      thickness: WALL,
      material: 'stone',
      color: wallColor,
      inner: 'plaster',
      innerColor: '#f3f0e9',
      openings,
      frameColor: SSN_DEEP,
    })

    // Stepped non-coplanar facade trim, framed window bays, balconies, fins, and cornice.
    batch.at([s.from[0], BASE, s.from[1]], s.ry, () => {
      // Base accent plinth stripe: back face at half + 0.03 (3 cm proud of wall face).
      batch.box('paint', [s.len / 2, 0.36, half + 0.07], [s.len + 0.14, 0.72, 0.08], { color: accentColor })

      // Upper closed-floor per-bay framed recessed windows.
      const topOpen = Math.max(...b.open)
      const usableLen = s.len - 2.6
      const bayCount = Math.max(1, Math.floor(usableLen / 3.4))
      const bayPitch = usableLen / bayCount
      const bayW = Math.min(2.2, bayPitch - 0.75)

      for (let f = topOpen + 1; f < b.floors; f++) {
        const fy = floorY(b, f) - BASE
        if (fy + 2.35 > H - BASE - 0.95) continue
        if (bayW >= 0.9) {
          for (let i = 0; i < bayCount; i++) {
            const bx = 1.3 + (i + 0.5) * bayPitch
            // Dark frame backplate (half + 0.06, depth 0.04)
            batch.box('paint', [bx, fy + 1.45, half + 0.06], [bayW + 0.16, 1.88, 0.04], { color: '#2b313a' })
            // Glass pane (half + 0.095, depth 0.03)
            batch.box('glass', [bx, fy + 1.45, half + 0.095], [bayW, 1.72, 0.03])
            // Vertical center mullion + overhanging sill & lintel (half + 0.13, depth 0.08)
            batch.box('paint', [bx, fy + 1.45, half + 0.13], [0.09, 1.74, 0.08], { color: '#2b313a' })
            batch.box('concrete', [bx, fy + 0.54, half + 0.13], [bayW + 0.28, 0.12, 0.08], { color: '#d8d3c8' })
            batch.box('concrete', [bx, fy + 2.37, half + 0.13], [bayW + 0.28, 0.12, 0.08], { color: '#d8d3c8' })
          }
        }
        // Subtle floor band below the window bay row.
        batch.box('paint', [s.len / 2, fy + 0.22, half + 0.09], [s.len + 0.16, 0.34, 0.08], { color: accentColor })
      }

      // Floor spandrel bands proud at half + 0.11 (back face at half + 0.06).
      for (let f = 1; f < b.floors; f++) {
        const fy = f * b.storey
        if (fy < H - BASE - 0.95) {
          batch.box('paint', [s.len / 2, fy, half + 0.11], [s.len + 0.2, 0.24, 0.1], { color: accentColor })
        }
      }

      // Projecting hostel balcony slabs + sleek steel railings on upper floors.
      if (isHostel && s.len >= 12) {
        const segCount = Math.max(2, Math.floor((s.len - 4) / 6.5))
        const segPitch = (s.len - 4) / segCount
        for (let f = 1; f < b.floors; f++) {
          const fy = floorY(b, f) - BASE
          if (fy + 1.3 > H - BASE - 0.95) continue
          for (let i = 0; i < segCount; i++) {
            const bx = 2 + (i + 0.5) * segPitch
            const bwSeg = Math.min(4.8, segPitch - 1.1)
            // Keep signage walls uncluttered directly over facade signboard center.
            const nearSignWall = (b.id === 'gents-hostel' && s.side === 'n') || (b.id === 'ladies-hostel' && s.side === 's')
            if (nearSignWall && Math.abs(bx - s.len / 2) < 4.8 && Math.abs(fy + BASE - (b.id === 'gents-hostel' ? 10.6 : 8.6)) < 2.2) continue
            // Balcony floor ledge protruding cleanly out to half + 0.67.
            batch.box('concrete', [bx, fy + 0.04, half + 0.35], [bwSeg, 0.14, 0.64], { color: '#d4cfc4' })
            // Top handrail & lower horizontal bar.
            const railZ = half + 0.62
            batch.box('steel', [bx, fy + 1.0, railZ], [bwSeg - 0.06, 0.05, 0.05], { color: '#3b424c' })
            batch.box('steel', [bx, fy + 0.2, railZ], [bwSeg - 0.06, 0.04, 0.04], { color: '#3b424c' })
            // Vertical railing pickets & end returns.
            const bars = Math.max(3, Math.floor(bwSeg / 0.85))
            for (let k = 0; k <= bars; k++) {
              const rx = bx - bwSeg / 2 + 0.06 + ((bwSeg - 0.12) * k) / bars
              batch.box('steel', [rx, fy + 0.58, railZ], [0.035, 0.86, 0.035], { color: '#3b424c' })
            }
            for (const end of [-1, 1]) {
              batch.box('steel', [bx + end * (bwSeg / 2 - 0.04), fy + 1.0, half + 0.36], [0.045, 0.05, 0.52], { color: '#3b424c' })
            }
          }
        }
      }

      // Vertical SSN-blue sun-breaker fins proud at half + 0.20 (depth 0.34), clear of doorways.
      if (fins) {
        const count = Math.max(2, Math.floor(s.len / 7.5))
        const finH = Math.max(1.2, H - BASE - 0.95)
        for (let i = 1; i < count; i++) {
          const fx = (i / count) * s.len
          const hitsDoor = b.doors.some((d) => {
            if (d.side !== s.side) return false
            const dc = s.along(d.side === 'e' || d.side === 'w' ? d.p[2] : d.p[0])
            return Math.abs(fx - dc) < d.width * 0.95
          })
          if (hitsDoor) continue
          batch.box('paint', [fx, finH / 2 + 0.05, half + 0.2], [0.28, finH, 0.34], { color: accentColor })
        }
      }

      // Top overhanging fascia (H - BASE - 0.85 .. H - BASE) proud at half + 0.16 (zero wall overlap).
      batch.box('paint', [s.len / 2, H - BASE - 0.425, half + 0.16], [s.len + 0.4, 0.85, 0.24], { color: accentColor })
      // Gold parapet coping cap strictly above wall top (H - BASE + 0.04 .. H - BASE + 0.20).
      batch.box('paint', [s.len / 2, H - BASE + 0.12, half + 0.2], [s.len + 0.54, 0.16, 0.34], { color: trimColor })
    })
  }

  // Solid roof slab strictly at y: H + 0.32, thickness: 0.32 (bottom flush at H + 0.00, zero overlap!).
  slab(batch, {
    x: [x0 - 0.22, x1 + 0.22],
    z: [z0 - 0.22, z1 + 0.22],
    y: H + 0.32,
    thickness: 0.32,
    material: 'concrete',
    color: '#c9cdd3',
  })
  if (hipCap) {
    batch.box('paint', [cx, H + 0.87, cz], [bw * 0.65, 1.1, bd * 0.65], { color: accentColor })
    batch.box('paint', [cx, H + 1.5, cz], [bw * 0.68, 0.16, bd * 0.68], { color: trimColor })
  } else {
    batch.box('concrete', [cx, H + 0.97, cz], [Math.min(14, bw * 0.4), 1.3, Math.min(10, bd * 0.35)], { color: '#d7d3ca' })
  }

  // Shaded entry portico canopy + grounded columns + chamfered bases/capitals at main entrance.
  if (portico && b.doors.length > 0) {
    const main = b.doors[0]
    const ry = doorList[0].ry
    const pw = main.width + 3.4
    const pd = 3.2
    const py = main.height + 0.65
    batch.at([main.p[0], BASE, main.p[2]], ry, () => {
      batch.box('paint', [0, py, pd / 2], [pw, 0.42, pd], { color: accentColor })
      batch.box('paint', [0, py + 0.27, pd / 2], [pw + 0.22, 0.12, pd + 0.22], { color: trimColor })
      batch.box('light', [0, py - 0.24, pd / 2], [pw - 1.2, 0.05, 0.35], { color: '#fff3d6' })
      // Lamp pool cleanly at y = 0.078 world (local -BASE + 0.078) — zero floating!
      const poolY = -BASE + 0.078
      batch.quad('lampPool', [[-pw / 2 - 1, poolY, pd + 3.5], [pw / 2 + 1, poolY, pd + 3.5], [pw / 2 + 1, poolY, -0.5], [-pw / 2 - 1, poolY, -0.5]], {
        uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
        color: '#ffe4b5',
      })
      for (const sx of [-1, 1]) {
        const px = sx * (pw / 2 - 0.35)
        const pz = pd - 0.35
        // Grounded column shaft reaching down to world y = -0.15 (-BASE - 0.00? -0.30 local!).
        batch.box('stone', [px, (py - 0.2 - BASE - 0.15) / 2, pz], [0.42, py + BASE + 0.05, 0.42], { color: CREAM, collide: true })
        // Chamfered plinth base & protective lower collar.
        batch.box('concrete', [px, -BASE + 0.02, pz], [0.64, BASE + 0.28, 0.64], { color: '#c8c3b8' })
        batch.box('paint', [px, 0.46, pz], [0.54, 0.88, 0.54], { color: accentColor })
        // Column capital collar beneath canopy.
        batch.box('paint', [px, py - 0.3, pz], [0.58, 0.18, 0.58], { color: trimColor })
      }
      // Solid grounded entrance threshold step (-0.20..+BASE world => height BASE + 0.20).
      batch.box('concrete', [0, (-BASE - 0.2) / 2, 0.8], [main.width + 1.8, BASE + 0.2, 1.8], { color: '#d4cfc4' })
    })
  }

  return { doors: doorList }
}

/** World position and rotation for mounting a facade `Signboard` cleanly proud of fins & fascia. */
export function signMount(b: Building, side: Side, yOffset = 5.0): { position: P3; rotation: [number, number, number] } {
  const { x0, x1, z0, z1 } = b.rect
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
  const out = 0.46
  if (side === 'e') return { position: [x1 + out, yOffset, cz], rotation: [0, Math.PI / 2, 0] }
  if (side === 'w') return { position: [x0 - out, yOffset, cz], rotation: [0, -Math.PI / 2, 0] }
  if (side === 'n') return { position: [cx, yOffset, z0 - out], rotation: [0, Math.PI, 0] }
  return { position: [cx, yOffset, z1 + out], rotation: [0, 0, 0] }
}
