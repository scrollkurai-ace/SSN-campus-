import type { P3, Place } from '../../types'
import {
  ALUMNI_AVENUE_ANCHOR,
  CLOCK_TOWER_HUB,
  CRICKET_FIELD_ANCHOR,
  MECH_GROUNDS_ANCHOR,
  OAT_ANCHOR,
  TRACK_OVAL_ANCHOR,
} from '../../data/ssnMapLayout'
import {
  BASE, BOYS_HOSTEL, BUILDINGS, CENTRAL_LIBRARY, GIRLS_HOSTEL, floorY, type Building,
} from '../../world/buildings'
import { useLift } from '../../world/lift'
import { PLACES, ROOMS, roomById, type Room } from '../../world/rooms'
import { COURT_RECTS, COURT_TREADS, COURT_Y, COVERED_RECTS, type Rect } from '../../world/site/data'

export interface Spot { p: P3; name: string; room?: string; radius?: number }

export type HostelId = 'boys' | 'girls'
export interface HostelInfo { id: HostelId; name: string; building: Building; lobby: string; room: string; laundry: [number, number]; counter: number; note: string }

const boysLobby = roomById('boys-lobby').spawn
const girlsLobby = roomById('girls-lobby').spawn
export const HOSTELS: Record<HostelId, HostelInfo> = {
  boys: {
    id: 'boys', name: 'Gents Hostel', building: BOYS_HOSTEL, lobby: 'boys-lobby', room: 'boys-room',
    laundry: [boysLobby[0] - 0.5, boysLobby[2] - 0.5], counter: 0,
    note: 'South-east courtyard beside the Open Air Theater and GH 5.',
  },
  girls: {
    id: 'girls', name: 'Ladies Hostel', building: GIRLS_HOSTEL, lobby: 'girls-lobby', room: 'girls-lobby',
    laundry: [girlsLobby[0] + 0.5, girlsLobby[2] - 0.5], counter: 0,
    note: 'North-west courtyard overlooking the trees and Sports Complex.',
  },
}

const within = (r: Rect, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1
const PAVED = Object.values(COURT_RECTS)
export function groundY(x: number, z: number): number {
  for (const r of COVERED_RECTS) if (within(r, x, z)) return BASE
  for (const r of PAVED) if (within(r, x, z)) return COURT_Y
  for (const t of COURT_TREADS) if (within(t, x, z)) return t.y
  return 0
}
const outdoors = (name: string, x: number, z: number, radius?: number): Spot => ({ name, p: [x, groundY(x, z), z], radius })
const inRoom = (id: string, name: string, dx = 0, dz = 0, radius?: number): Spot => {
  const r = roomById(id)
  return { name, room: id, radius, p: [r.spawn[0] + dx, r.spawn[1], r.spawn[2] + dz] }
}

const b0 = TRACK_OVAL_ANCHOR.basketballCourts[0].bbox
const p96 = ALUMNI_AVENUE_ANCHOR.plaques[0].p
const p27 = ALUMNI_AVENUE_ANCHOR.plaques[ALUMNI_AVENUE_ANCHOR.plaques.length - 1].p
const CUSTOM: Record<string, Spot> = {
  fountain: outdoors('Circular Fountain & Bougainvillea Garden', 0, 15.2, 12),
  alumni: outdoors('Alumni Avenue', ALUMNI_AVENUE_ANCHOR.centroid[0], ALUMNI_AVENUE_ANCHOR.centroid[1], 8),
  'alumni-plaque': outdoors('Alumni Avenue Sapling Bed', 78, -33.5, 4),
  'clock-tower': outdoors('Clock Tower Park', CLOCK_TOWER_HUB.center[0], -48.5, 14),
  'alumni-tree': outdoors('SSN Alumni Memories Tree', 278.5, -82.1, 7),
  clans: outdoors('House corner', -14.5, 29, 5),
  oat: outdoors('Open Air Theater', OAT_ANCHOR.center[0], 66, 9),
  invente: outdoors('Invente Tech Booths', 114, 68, 6),
  ashwins: outdoors('Ashwins Store', 14, -61, 5),
  'mech-grounds': outdoors('Mech Grounds', MECH_GROUNDS_ANCHOR.centroid[0], MECH_GROUNDS_ANCHOR.centroid[1], 10),
  cricket: outdoors('SSN Cricket Field', CRICKET_FIELD_ANCHOR.centroid[0], CRICKET_FIELD_ANCHOR.centroid[1], 12),
  basketball: outdoors('Basketball Court 1', (b0.x0 + b0.x1) / 2, b0.z1 + 3.2, 6),
  snu: outdoors('Shiv Nadar University', -233, -12, 8),
  'sw-lake': outdoors('Kalavakkam Lakefront', -168, 55, 8),
  'library-notes': inRoom('library', 'Central Library reading desk', -0.4, 0.8, 3.4),
  'library-top': inRoom('library-upper', 'Library upper reading gallery', 0, 0, 5),
  'farewell-stage': inRoom('main-auditorium', 'Main Auditorium stage', 0, 0, 6),
  'plaque-1996': outdoors('1996 Founding Batch plaque', p96[0], p96[2] + 2.6, 3.0),
  'plaque-2027': outdoors('2027 Batch plaque', p27[0], p27[2] + 2.6, 3.0),
}

export const PLACE_IDS = new Set(PLACES.map((p) => p.id))

export function spotOf(ref: string, hostel: HostelId): Spot {
  const [kind, id] = ref.split(':') as [string, string]
  if (kind === 'place') {
    const p = PLACES.find((q) => q.id === id)
    if (p) return { p: p.spawn, name: p.name }
  } else if (kind === 'room') {
    const r = roomById(id)
    return { p: r.spawn, name: r.name, room: r.id }
  } else if (kind === 'hostel') {
    const h = HOSTELS[hostel]
    if (id === 'room') { const r = roomById(h.room); return { p: r.spawn, name: `Your room, ${h.name}`, room: r.id } }
    if (id === 'laundry') {
      const r = roomById(h.lobby)
      return { p: [h.laundry[0], r.spawn[1], h.laundry[1]], name: `Laundry counter, ${h.name}`, room: r.id }
    }
    const r = roomById(h.lobby)
    return { p: r.spawn, name: r.name, room: r.id }
  } else if (CUSTOM[id]) return CUSTOM[id]
  throw new Error(`No spot "${ref}"`)
}
export const CUSTOM_IDS = Object.keys(CUSTOM)

const buildingOf = (room: Room): Building => BUILDINGS.find((b) => b.id === room.building)!
const LOOSE = 0.6
export function buildingAt(x: number, y: number, z: number): Building | null {
  for (const b of BUILDINGS) {
    if (x < b.rect.x0 - LOOSE || x > b.rect.x1 + LOOSE || z < b.rect.z0 - LOOSE || z > b.rect.z1 + LOOSE || y > b.height) continue
    if (b.voids.some((v) => within(v, x, z) && v.levels.some((l) => Math.abs(floorY(b, l) - y) < 2))) return null
    return b
  }
  return null
}
const homeOf = (x: number, y: number, z: number): Building | null => {
  const b = buildingAt(x, y, z)
  if (b) return b
  const r = ROOMS.find((o) => o.outdoor && within(o, x, z) && Math.abs(o.spawn[1] - y) < 2)
  return r ? buildingOf(r) : null
}
export const levelAt = (b: Building, y: number) => Math.max(0, Math.round((y - BASE) / b.storey))

export interface Lead { p: P3; note: string }
const lead: Lead = { p: [0, 0, 0], note: '' }
const to = (p: Readonly<P3>, note: string): Lead => {
  lead.p[0] = p[0]; lead.p[1] = p[1]; lead.p[2] = p[2]
  lead.note = note
  return lead
}
const core: P3 = [0, 0, 0]

export function leadTo(spot: Spot, x: number, y: number, z: number): Lead {
  if (!spot.room) {
    const here = homeOf(x, y, z)
    if (here && levelAt(here, y) > 0) return toCore(here, y, 'Take the lift down')
    return to(spot.p, '')
  }
  const room = roomById(spot.room), b = buildingOf(room), level = levelAt(b, spot.p[1])
  const here = homeOf(x, y, z)
  const inside = here?.id === b.id
  if (!inside) {
    if (here && levelAt(here, y) > 0) return toCore(here, y, 'Take the lift down')
    const door = b.doors[0]
    const out = 1.2, dx = door.side === 'e' ? out : door.side === 'w' ? -out : 0, dz = door.side === 's' ? out : door.side === 'n' ? -out : 0
    core[0] = door.p[0] + dx; core[1] = door.p[1]; core[2] = door.p[2] + dz
    return to(core, `Go in: ${b.name}`)
  }
  const mine = levelAt(b, y)
  if (mine === level || (room.tall > 1 && Math.abs(spot.p[1] - y) < 2)) return to(spot.p, '')
  return toCore(b, y, level ? `Take the lift to level ${level}` : 'Take the lift down')
}

const liftFront = (b: Building): [number, number] => {
  const w = b.core.x1 - b.core.x0
  if (w < 0.5) return [(b.rect.x0 + b.rect.x1) / 2, (b.rect.z0 + b.rect.z1) / 2]
  const czMid = (b.core.z0 + b.core.z1) / 2
  const leftSide = b.core.x0 - b.rect.x0 < b.rect.x1 - b.core.x1
  return [leftSide ? Math.min(b.rect.x1 - 0.8, b.core.x1 + 1.2) : Math.max(b.rect.x0 + 0.8, b.core.x0 - 1.2), czMid]
}
export const LIFTS: Record<string, [number, number]> = Object.fromEntries(BUILDINGS.map((b) => [b.id, liftFront(b)]))
function toCore(b: Building, y: number, note: string): Lead {
  const level = levelAt(b, y), live = useLift.getState().stops[b.id]?.find((s) => s.level === level)?.spawn
  core[0] = live ? live[0] : LIFTS[b.id][0]
  core[1] = floorY(b, level)
  core[2] = live ? live[2] : LIFTS[b.id][1]
  return to(core, note)
}

export const unsure = (s: Room | Place) => ('confidence' in s ? s.confidence !== 'confirmed' : s.placement !== 'confirmed' || s.look !== 'confirmed')

export interface Travel { id: string; name: string; p: P3; heading: number; level: number; building: string | null; guess: boolean; blurb: string; kind: string }
export const TRAVEL: readonly Travel[] = [
  ...PLACES.map((p): Travel => ({ id: p.id, name: p.name, p: p.spawn, heading: p.heading, level: 0, building: null, guess: unsure(p), blurb: p.blurb, kind: p.kind })),
  ...ROOMS.map((r): Travel => {
    const b = buildingOf(r), dx = (r.x0 + r.x1) / 2 - r.spawn[0], dz = (r.z0 + r.z1) / 2 - r.spawn[2]
    return {
      id: `room:${r.id}`, name: r.name, p: r.spawn, heading: Math.atan2(-dx, -dz), level: r.level, building: b.id, guess: unsure(r), kind: 'room',
      blurb: `${b.name} — stylized alumni walk-through interior.`,
    }
  }),
]
export { CENTRAL_LIBRARY }
