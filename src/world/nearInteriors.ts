import type { ComponentType } from 'react'
import { create } from 'zustand'
import type { P3 } from '../types'
import {
  ASHWINS_BLOCK,
  BIOMED_BLOCK,
  BOYS_HOSTEL,
  CENTRAL_LIBRARY,
  CHEM_BLOCK,
  CIVIL_BLOCK,
  CSE_BLOCK,
  ECE_BLOCK,
  FRESHERS_BLOCK,
  GIRLS_HOSTEL,
  IFOUND,
  INDOOR_STADIUM,
  IT_BLOCK,
  MAIN_AUDITORIUM,
  MAIN_CANTEEN,
  MECH_BLOCK,
  ME_DEPT_BLOCK,
  MINI_AUDITORIUM,
  PHYSICS_CHEM_LAB,
  SACE_BLOCK,
  SNU_BLOCK,
  SOM_BLOCK,
  inner,
  type Box2,
  type Building,
  type Glazing,
  type Side,
} from './buildings'

export interface Space3 extends Box2 { y0: number; y1: number }
export type InView = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => boolean
export interface Interior {
  id: string
  building: Building
  load: () => Promise<{ default: ComponentType }>
  owns: Space3[]
  near: number
  seen: (x: number, y: number, z: number, view?: InView) => boolean
}

export const SLACK = 26

const box = (r: Box2, y0 = -3, y1 = 40): Space3 => ({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0, y1 })
const holds = (b: Space3, x: number, y: number, z: number) =>
  x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y > b.y0 && y < b.y1

export const away = (r: Box2, x: number, z: number) =>
  Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1))

const inside = (b: Building, x: number, z: number, m = 0.5) => away(b.rect, x, z) <= m
const GRAZE = 0.14

export const facing = (side: Side, at: number, from: number, to: number, reach: number) => (x: number, z: number) => {
  const [out, along] = side === 'e' ? [x - at, z] : side === 'w' ? [at - x, z] : side === 's' ? [z - at, x] : [at - z, x]
  const d = Math.hypot(out, Math.max(from - along, 0, along - to))
  return out > -0.6 && d < reach && (d < 12 || out > d * GRAZE)
}

const doorSeen = (b: Building, reach = 34): Interior['seen'] => {
  const checks = b.doors.map((d) => {
    const along = d.side === 'e' || d.side === 'w' ? d.p[2] : d.p[0]
    const front = facing(d.side, d.side === 'e' || d.side === 'w' ? d.p[0] : d.p[2], along - d.width / 2, along + d.width / 2, reach)
    const px = d.side === 'n' || d.side === 's' ? d.width / 2 : 0
    const pz = d.width / 2 - px
    return (x: number, y: number, z: number, view?: InView) =>
      Math.abs(y - d.p[1] - 1.6) < 6 &&
      front(x, z) &&
      (!view || view(d.p[0] - px, d.p[1], d.p[2] - pz, d.p[0] + px, d.p[1] + d.height, d.p[2] + pz))
  })
  return (x, y, z, view) => checks.some((fn) => fn(x, y, z, view))
}

const through = (g: Glazing, reach: number): Interior['seen'] => {
  const front = facing(g.side, g.at, g.from, g.to, reach)
  const ew = g.side === 'e' || g.side === 'w'
  const x0 = ew ? g.at : g.from, x1 = ew ? g.at : g.to
  const z0 = ew ? g.from : g.at, z1 = ew ? g.to : g.at
  return (x, y, z, view) =>
    y > g.y0 - 2 && y < g.y1 + 6 && front(x, z) && (!view || view(x0, g.y0, z0, x1, g.y1, z1))
}

const seenFor = (b: Building, reach = 40): Interior['seen'] => {
  const ds = doorSeen(b, reach)
  const gs = b.glazing.map((g) => through(g, reach + 12))
  return (x, y, z, view) => inside(b, x, z) || ds(x, y, z, view) || gs.some((fn) => fn(x, y, z, view))
}

const entry = (b: Building, load: () => Promise<{ default: ComponentType }>, near = 48): Interior => ({
  id: b.id,
  building: b,
  load,
  owns: [box(inner(b), -3, 40)],
  near,
  seen: seenFor(b),
})

export const INTERIORS: readonly Interior[] = [
  entry(SACE_BLOCK, () => import('../interiors/ssn/Sace'), 48),
  entry(IFOUND, () => import('../interiors/ssn/IFound'), 48),
  entry(MAIN_AUDITORIUM, () => import('../interiors/ssn/MainAuditorium'), 50),
  entry(MAIN_CANTEEN, () => import('../interiors/ssn/Canteen'), 46),
  entry(SOM_BLOCK, () => import('../interiors/ssn/Som'), 52),
  entry(ASHWINS_BLOCK, () => import('../interiors/ssn/Ashwins'), 42),
  entry(CENTRAL_LIBRARY, () => import('../interiors/ssn/Library'), 52),
  entry(CSE_BLOCK, () => import('../interiors/ssn/Cse'), 52),
  entry(IT_BLOCK, () => import('../interiors/ssn/It'), 52),
  entry(MECH_BLOCK, () => import('../interiors/ssn/Mechanical'), 48),
  entry(ME_DEPT_BLOCK, () => import('../interiors/ssn/MeDept'), 48),
  entry(ECE_BLOCK, () => import('../interiors/ssn/Ece'), 58),
  entry(CIVIL_BLOCK, () => import('../interiors/ssn/Civil'), 56),
  entry(CHEM_BLOCK, () => import('../interiors/ssn/Chemical'), 56),
  entry(BIOMED_BLOCK, () => import('../interiors/ssn/Biomedical'), 50),
  entry(BOYS_HOSTEL, () => import('../interiors/ssn/BoysHostel'), 48),
  entry(GIRLS_HOSTEL, () => import('../interiors/ssn/GirlsHostel'), 46),
  entry(INDOOR_STADIUM, () => import('../interiors/ssn/IndoorStadium'), 52),
  entry(FRESHERS_BLOCK, () => import('../interiors/ssn/Freshers'), 48),
  entry(MINI_AUDITORIUM, () => import('../interiors/ssn/MiniAuditorium'), 44),
  entry(PHYSICS_CHEM_LAB, () => import('../interiors/ssn/PhysicsChem'), 48),
  entry(SNU_BLOCK, () => import('../interiors/ssn/Snu'), 54),
]

export function outlook(_r: Box2, _x: number, _y: number, _z: number): boolean {
  return true
}

export type Phase = 'loading' | 'ready' | 'failed'
export const useInteriors = create<{ phase: Partial<Record<string, Phase>> }>()(() => ({ phase: {} }))
export const setPhase = (id: string, phase: Phase | null) =>
  useInteriors.setState((s) => {
    const { [id]: _, ...rest } = s.phase
    return { phase: phase ? { ...rest, [id]: phase } : rest }
  })

export function missingAt(x: number, y: number, z: number): Interior | null {
  const { phase } = useInteriors.getState()
  for (let i = 0; i < INTERIORS.length; i++) {
    const it = INTERIORS[i]
    if (phase[it.id] === 'ready') continue
    for (let k = 0; k < it.owns.length; k++) if (holds(it.owns[k], x, y, z)) return it
  }
  return null
}
export const floorReady = (x: number, y: number, z: number) => missingAt(x, y, z) === null
export const missingFor = (p: P3) => missingAt(p[0], p[1] + 0.1, p[2])
