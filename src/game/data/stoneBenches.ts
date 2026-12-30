import type { P3 } from '../../types'
import type { Look } from './npcs'

export interface StoneBenchDef {
  readonly id: string
  readonly p: P3
  /** Facing direction of anyone seated (0 = north -z, PI = south +z, -PI/2 = east +x, PI/2 = west -x). */
  readonly heading: number
}

export interface SeatedBenchNpc {
  readonly id: string
  readonly name: string
  readonly benchIndex: number
  /** Local seat offset along the bench (-0.42 or +0.42 m). */
  readonly slotOffset: number
  readonly look: Look
}

/** 30 carved granite stone benches lining major shaded SSN pathways (verified clear of buildings, aprons, roads & existing wood benches). */
export const STONE_BENCHES: readonly StoneBenchDef[] = [
  // Clock Tower outer approaches (around [38.9, -65.4], outside r = 14.8 m)
  { id: 'sb-ct-n1', p: [34.0, 0, -82.0], heading: Math.PI },
  { id: 'sb-ct-n2', p: [44.0, 0, -82.0], heading: Math.PI },
  { id: 'sb-ct-s1', p: [33.0, 0, -49.5], heading: 0 },
  { id: 'sb-ct-s2', p: [45.0, 0, -49.5], heading: 0 },
  { id: 'sb-ct-e1', p: [56.5, 0, -58.5], heading: Math.PI / 2 },
  { id: 'sb-ct-w1', p: [21.5, 0, -58.5], heading: -Math.PI / 2 },
  // Bougainvillea Fountain outer walkway approaches (outside r = 12.8 m)
  { id: 'sb-fnt-n1', p: [-4.2, 0, -16.5], heading: -Math.PI / 2 },
  { id: 'sb-fnt-n2', p: [4.2, 0, -16.5], heading: Math.PI / 2 },
  { id: 'sb-fnt-s1', p: [-4.2, 0, 18.0], heading: -Math.PI / 2 },
  { id: 'sb-fnt-s2', p: [-4.2, 0, 34.0], heading: -Math.PI / 2 },
  { id: 'sb-fnt-e1', p: [15.8, 0, -4.0], heading: Math.PI },
  { id: 'sb-fnt-w1', p: [-14.2, 0, 3.8], heading: 0 },
  // Alumni Avenue shaded curbs
  { id: 'sb-alu-1', p: [74.0, 0, -32.5], heading: 0 },
  { id: 'sb-alu-2', p: [128.0, 0, -32.5], heading: 0 },
  { id: 'sb-alu-3', p: [154.0, 0, -32.5], heading: 0 },
  { id: 'sb-alu-4', p: [42.0, 0, -32.5], heading: 0 },
  // OMR East Boulevard sides
  { id: 'sb-omr-1', p: [330.0, 0, -14.2], heading: Math.PI },
  { id: 'sb-omr-2', p: [368.0, 0, -14.2], heading: Math.PI },
  { id: 'sb-omr-3', p: [338.0, 0, 5.2], heading: 0 },
  { id: 'sb-omr-4', p: [392.0, 0, 5.2], heading: 0 },
  // Academic spines (CSE/IT, Central Library, ECE, Chemical, Biomed)
  { id: 'sb-cse-1', p: [88.0, 0, 32.0], heading: 0 },
  { id: 'sb-it-1', p: [64.0, 0, 32.0], heading: 0 },
  { id: 'sb-lib-1', p: [24.0, 0, 40.2], heading: 0 },
  { id: 'sb-ece-1', p: [-26.0, 0, 58.0], heading: -Math.PI / 2 },
  { id: 'sb-chem-1', p: [94.0, 0, 129.0], heading: Math.PI },
  { id: 'sb-bme-1', p: [143.0, 0, 156.0], heading: -Math.PI / 2 },
  // SW Lakefront, Mini Auditorium & Hostel pathways
  { id: 'sb-lake-1', p: [-164.0, 0, 62.0], heading: -Math.PI / 2 },
  { id: 'sb-lake-2', p: [-182.0, 0, 82.0], heading: Math.PI },
  { id: 'sb-gh-1', p: [216.0, 0, 94.0], heading: 0 },
  { id: 'sb-lh-1', p: [-20.0, 0, -96.0], heading: Math.PI },
  // Campus Snacks & Beverages patio benches between Civil & EEE (x1 = 67.4) and Chemical (x0 = 77.5)
  { id: 'sb-snacks-w', p: [68.9, 0, 139.0], heading: -Math.PI / 2 },
  { id: 'sb-snacks-e', p: [76.0, 0, 139.0], heading: Math.PI / 2 },
  { id: 'sb-snacks-s', p: [72.45, 0, 150.8], heading: 0 },
]

export const BENCH_SEAT_Y = 0.48
const SLOT_OFFSETS = [-0.46, 0.46] as const

/** Extra Clock Tower, Fountain, Ashwins, Alumni Ave, and SW Lakefront benches matching `structures.ts` `BENCH_DEFS`. */
const PARK_BENCH_SEATS: readonly { readonly p: readonly [number, number]; readonly heading: number; readonly y: number }[] = [
  { p: [-11.4, -11.4], heading: Math.PI * 0.75, y: 0.47 },
  { p: [11.4, -11.4], heading: -Math.PI * 0.75, y: 0.47 },
  { p: [-11.4, 11.4], heading: Math.PI * 0.25, y: 0.47 },
  { p: [11.4, 11.4], heading: -Math.PI * 0.25, y: 0.47 },
  { p: [23.1, -65.4], heading: -Math.PI / 2, y: 0.47 },
  { p: [54.7, -65.4], heading: Math.PI / 2, y: 0.47 },
  { p: [27.5, -76.8], heading: Math.PI * 0.75, y: 0.47 },
  { p: [50.3, -76.8], heading: -Math.PI * 0.75, y: 0.47 },
  { p: [13.5, -64.5], heading: -Math.PI / 2, y: 0.47 },
  { p: [52, -32.5], heading: 0, y: 0.47 },
  { p: [104, -32.5], heading: 0, y: 0.47 },
  { p: [-198, 56], heading: Math.PI, y: 0.47 },
]

/** 4 open seat slots around the Alumni Memories Tree circular stone bench (`[285, -82.1]`, `r = 3.04 m`). */
const ALUMNI_TREE_BENCH_SEATS: readonly { readonly position: P3; readonly heading: number }[] = [
  0, Math.PI / 2, Math.PI, Math.PI * 1.5,
].map((a) => ({
  position: [285 + Math.cos(a) * 3.04, 0.50, -82.1 + Math.sin(a) * 3.04] as P3,
  // Face outward away from trunk (AvatarRig faces local -Z).
  heading: Math.atan2(-Math.cos(a), -Math.sin(a)),
}))

/** 10 "Sweets & Snacks" seated NPCs resting on stone benches across the campus. */
export const SEATED_BENCH_NPCS: readonly SeatedBenchNpc[] = [
  { id: 'sb-npc-0', name: 'Filter Coffee Jr', benchIndex: 0, slotOffset: -0.46, look: { skin: 1, hair: 0, top: '#0b3d91', bottom: '#2b3550', glasses: true } },
  { id: 'sb-npc-1', name: 'Crispy Dosa', benchIndex: 3, slotOffset: 0.46, look: { skin: 2, hair: 1, top: '#d99b26', bottom: '#34363c', long: true } },
  { id: 'sb-npc-2', name: 'Bun Butter Jam', benchIndex: 6, slotOffset: -0.46, look: { skin: 0, hair: 2, top: '#f4f1ea', bottom: '#0b3d91', pack: true } },
  { id: 'sb-npc-3', name: 'Elaneer Payasam', benchIndex: 8, slotOffset: 0.46, look: { skin: 3, hair: 0, top: '#187a82', bottom: '#1f2226', kurta: true, long: true } },
  { id: 'sb-npc-4', name: 'Oreo Shake', benchIndex: 12, slotOffset: -0.46, look: { skin: 4, hair: 2, top: '#a5523f', bottom: '#2b3550' } },
  { id: 'sb-npc-5', name: 'Puff Master', benchIndex: 14, slotOffset: 0.46, look: { skin: 5, hair: 1, top: '#1a5cc8', bottom: '#34363c', glasses: true } },
  { id: 'sb-npc-6', name: 'Parotta Salna', benchIndex: 17, slotOffset: -0.46, look: { skin: 2, hair: 0, top: '#2d6e52', bottom: '#2b3550' } },
  { id: 'sb-npc-7', name: 'Kothu Parotta', benchIndex: 20, slotOffset: 0.46, look: { skin: 1, hair: 2, top: '#c97b1e', bottom: '#1f2226' } },
  { id: 'sb-npc-8', name: 'Banana Chips', benchIndex: 24, slotOffset: -0.46, look: { skin: 0, hair: 0, top: '#8c3b8f', bottom: '#34363c', long: true, dupatta: true, accent: '#f4f1ea' } },
  { id: 'sb-npc-9', name: 'Sweet Pongal', benchIndex: 26, slotOffset: 0.46, look: { skin: 3, hair: 1, top: '#0b3d91', bottom: '#6b5a48', kurta: true } },
  // Break-time students chatting beside Campus Snacks & Beverages (slot +0.46 left open on every bench for player 'C'!)
  { id: 'sb-npc-10', name: 'Rose Milk', benchIndex: 30, slotOffset: -0.46, look: { skin: 2, hair: 1, top: '#e8589a', bottom: '#2b3550', long: true } },
  { id: 'sb-npc-11', name: 'Egg Puff', benchIndex: 31, slotOffset: -0.46, look: { skin: 1, hair: 0, top: '#d99b26', bottom: '#1f2226', glasses: true } },
  { id: 'sb-npc-12', name: 'Bread Omelette', benchIndex: 32, slotOffset: -0.46, look: { skin: 4, hair: 2, top: '#187a82', bottom: '#34363c', pack: true } },
]

/** Computes the world seat position for slot offset `dx` along a bench facing `heading`. */
export function benchSlotPos(bench: StoneBenchDef, dx: number): P3 {
  const rx = Math.cos(bench.heading)
  const rz = -Math.sin(bench.heading)
  return [bench.p[0] + rx * dx, BENCH_SEAT_Y, bench.p[2] + rz * dx]
}

const OCCUPIED = new Set<string>(SEATED_BENCH_NPCS.map((n) => `${n.benchIndex}:${n.slotOffset}`))

/** Returns the nearest empty stone-bench, park-bench, or Alumni Tree bench seat within `maxDist` (default 2.7 m). */
export function nearestEmptyBenchSeat(x: number, y: number, z: number, maxDist = 2.7): { position: P3; heading: number } | null {
  if (Math.abs(y) > 1.5) return null
  let best: { position: P3; heading: number } | null = null
  let bestD = maxDist
  for (let i = 0; i < STONE_BENCHES.length; i++) {
    const b = STONE_BENCHES[i]
    for (const dx of SLOT_OFFSETS) {
      if (OCCUPIED.has(`${i}:${dx}`)) continue
      const pos = benchSlotPos(b, dx)
      const d = Math.hypot(pos[0] - x, pos[2] - z)
      if (d < bestD) {
        bestD = d
        best = { position: pos, heading: b.heading }
      }
    }
  }
  for (const b of PARK_BENCH_SEATS) {
    const rx = Math.cos(b.heading), rz = -Math.sin(b.heading)
    for (const dx of SLOT_OFFSETS) {
      const px = b.p[0] + rx * dx, pz = b.p[1] + rz * dx
      const d = Math.hypot(px - x, pz - z)
      if (d < bestD) {
        bestD = d
        best = { position: [px, b.y, pz], heading: b.heading }
      }
    }
  }
  for (const slot of ALUMNI_TREE_BENCH_SEATS) {
    const d = Math.hypot(slot.position[0] - x, slot.position[2] - z)
    if (d < bestD) {
      bestD = d
      best = slot
    }
  }
  return best
}
