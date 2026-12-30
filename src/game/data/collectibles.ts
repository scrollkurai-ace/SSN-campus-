import type { P3 } from '../../types'
import { OUTDOOR_FINDS_LAYOUT } from '../../data/ssnMapLayout'
import { roomById } from '../../world/rooms'
import { groundY } from './places'

/** 24 outdoor canteen puffs & filter coffees + 16 indoor SSN crest tiles: 40 collectibles in total. */
export interface Collectible { id: string; kind: 'puff' | 'chai' | 'tile'; p: P3; where: string }

const outdoor = (f: (typeof OUTDOOR_FINDS_LAYOUT)[number]): Collectible => {
  // Keep Alumni Avenue pickups clear of the 32 batch plaque pedestals at z = -39.
  const x = f.x
  const z = f.id.startsWith('alumni-') ? -36.5 : f.z
  return { id: `${f.kind}-${f.id}`, kind: f.kind, p: [x, groundY(x, z), z], where: f.where }
}

const tile = (room: string, dx = 0, dz = 0): Collectible => {
  const r = roomById(room)
  return { id: `tile-${room}`, kind: 'tile', p: [r.spawn[0] + dx, r.spawn[1], r.spawn[2] + dz], where: r.name }
}

export const COLLECTIBLES: readonly Collectible[] = [
  ...OUTDOOR_FINDS_LAYOUT.map(outdoor),
  tile('cse-lobby', 0.8, 0),
  tile('it-lobby', 0.8, 0),
  tile('ece-lobby', 0.8, 0),
  tile('eee-lobby', 0.8, 0),
  tile('mech-hall', 0.6, 0),
  tile('me-dept-hall', 0.6, 0),
  tile('civil-lab', 0.6, 0),
  tile('chem-lab', 0.6, 0),
  tile('biomed-lab', 0.6, 0),
  tile('snu-lobby', 0.8, 0),
  tile('sace-lobby', 0.6, 0),
  tile('som-lobby', 0.6, 0),
  tile('ifound-lobby', 0.6, 0),
  tile('library', 0.8, -0.6),
  tile('main-auditorium', -0.8, 0),
  tile('main-canteen', 0.8, 0),
]
