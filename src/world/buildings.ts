import type { Confidence, P3 } from '../types'
import { BASE, SSN_BUILDINGS, WALL, type Box2, type Side } from './ssnLandmarks'

export type { Box2, Side }
export { BASE, WALL }

/**
 * Building contract between shells and interiors — all 23 enterable buildings derived from
 * the official SSN Campus Map layout in `src/data/ssnMapLayout.ts`.
 */
export interface DoorSpec {
  id: string; p: P3; side: Side; width: number; height: number
  shut?: true
}
export interface Glazing { side: Side; at: number; from: number; to: number; y0: number; y1: number }
export interface Building {
  id: string
  name: string
  nameConfidence: Confidence | 'placeholder'
  rect: Box2
  storey: number
  floors: number
  height: number
  open: number[]
  voids: (Box2 & { id: string; levels: number[] })[]
  core: Box2
  core2?: Box2
  doors: DoorSpec[]
  glazing: Glazing[]
  airs?: Glazing[]
}

export const floorY = (b: Pick<Building, 'storey'>, level: number) => BASE + level * b.storey
export const inner = (b: Building): Box2 => ({ x0: b.rect.x0 + WALL, x1: b.rect.x1 - WALL, z0: b.rect.z0 + WALL, z1: b.rect.z1 - WALL })

function clampDoor(r: Box2, side: Side, raw: readonly [number, number], width: number): P3 {
  const m = width / 2 + 0.5
  if (side === 'e') return [r.x1, BASE, Math.min(r.z1 - m, Math.max(r.z0 + m, raw[1]))]
  if (side === 'w') return [r.x0, BASE, Math.min(r.z1 - m, Math.max(r.z0 + m, raw[1]))]
  if (side === 's') return [Math.min(r.x1 - m, Math.max(r.x0 + m, raw[0])), BASE, r.z1]
  return [Math.min(r.x1 - m, Math.max(r.x0 + m, raw[0])), BASE, r.z0]
}

function glazingOnSide(r: Box2, side: Side, doorP: P3, doorW: number, y0: number, y1: number): Glazing[] {
  const isEW = side === 'e' || side === 'w'
  const at = side === 'e' ? r.x1 : side === 'w' ? r.x0 : side === 's' ? r.z1 : r.z0
  const lo = (isEW ? r.z0 : r.x0) + 1.2
  const hi = (isEW ? r.z1 : r.x1) - 1.2
  const dp = isEW ? doorP[2] : doorP[0]
  const out: Glazing[] = []
  const leftEnd = dp - doorW / 2 - 1.0
  const rightStart = dp + doorW / 2 + 1.0
  if (leftEnd - lo > 1.8) out.push({ side, at, from: lo, to: leftEnd, y0, y1 })
  if (hi - rightStart > 1.8) out.push({ side, at, from: rightStart, to: hi, y0, y1 })
  return out
}

const make = (
  s: { readonly id: string; readonly name: string; readonly rect: Box2; readonly storey: number; readonly floors: number; readonly height: number; readonly open: readonly number[]; readonly core: Box2; readonly door: { readonly side: Side; readonly p: readonly [number, number] } },
  doorW = 2.6,
  doorH = 2.7,
): Building => {
  const dp = clampDoor(s.rect, s.door.side, s.door.p, doorW)
  return {
    id: s.id,
    name: s.name,
    nameConfidence: 'confirmed',
    rect: { ...s.rect },
    storey: s.storey,
    floors: s.floors,
    height: s.height,
    open: [...s.open],
    voids: [],
    core: { ...s.core },
    doors: [{ id: `${s.id}-main`, p: dp, side: s.door.side, width: doorW, height: doorH }],
    glazing: glazingOnSide(s.rect, s.door.side, dp, doorW, 0.9, Math.min(3.4, s.storey - 0.5)),
  }
}

export const SACE_BLOCK = make(SSN_BUILDINGS.sace, 2.8, 2.8)
export const IFOUND = make(SSN_BUILDINGS.ifound, 2.8, 2.8)
export const MAIN_AUDITORIUM = make(SSN_BUILDINGS.mainAuditorium, 3.2, 3.0)
export const MAIN_CANTEEN = make(SSN_BUILDINGS.canteen, 2.8, 2.8)
export const SOM_BLOCK = make(SSN_BUILDINGS.som, 2.8, 2.8)
export const ASHWINS_BLOCK = make(SSN_BUILDINGS.ashwins, 2.6, 2.7)
export const CENTRAL_LIBRARY = make(SSN_BUILDINGS.library, 3.0, 3.0)
export const CSE_BLOCK = make(SSN_BUILDINGS.cse, 2.8, 2.8)
export const IT_BLOCK = make(SSN_BUILDINGS.it, 2.8, 2.8)
export const MECH_BLOCK = make(SSN_BUILDINGS.mechanical, 2.8, 2.8)
export const ME_DEPT_BLOCK = make(SSN_BUILDINGS.meDept, 2.6, 2.7)
export const ECE_BLOCK = make(SSN_BUILDINGS.ece, 3.0, 2.8)
export const CIVIL_BLOCK = make(SSN_BUILDINGS.civil, 3.0, 2.8)
export const CHEM_BLOCK = make(SSN_BUILDINGS.chemical, 3.0, 2.8)
export const BIOMED_BLOCK = make(SSN_BUILDINGS.biomedical, 2.8, 2.8)
export const BOYS_HOSTEL = make(SSN_BUILDINGS.boysHostel, 2.6, 2.7)
export const GIRLS_HOSTEL = make(SSN_BUILDINGS.girlsHostel, 2.6, 2.7)
export const INDOOR_STADIUM = make(SSN_BUILDINGS.indoorStadium, 3.2, 3.0)
export const FRESHERS_BLOCK = make(SSN_BUILDINGS.freshersBlock, 2.6, 2.7)
export const MINI_AUDITORIUM = make(SSN_BUILDINGS.miniAuditorium, 2.6, 2.7)
export const PHYSICS_CHEM_LAB = make(SSN_BUILDINGS.physicsChemLab, 2.8, 2.8)
export const SNU_BLOCK = make(SSN_BUILDINGS.snu, 3.0, 2.8)

export const BUILDINGS = [
  SACE_BLOCK,
  IFOUND,
  MAIN_AUDITORIUM,
  MAIN_CANTEEN,
  SOM_BLOCK,
  ASHWINS_BLOCK,
  CENTRAL_LIBRARY,
  CSE_BLOCK,
  IT_BLOCK,
  MECH_BLOCK,
  ME_DEPT_BLOCK,
  ECE_BLOCK,
  CIVIL_BLOCK,
  CHEM_BLOCK,
  BIOMED_BLOCK,
  BOYS_HOSTEL,
  GIRLS_HOSTEL,
  INDOOR_STADIUM,
  FRESHERS_BLOCK,
  MINI_AUDITORIUM,
  PHYSICS_CHEM_LAB,
  SNU_BLOCK,
] as const

export const BRIDGES: (Box2 & { id: string; y: number; walkable: boolean; confidence: Confidence })[] = []
