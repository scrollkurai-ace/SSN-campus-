import type { Confidence, P3, Place } from '../types'
import {
  ASHWINS_BLOCK,
  BASE,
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
  floorY,
  inner,
  type Box2,
  type Building,
  type Side,
} from './buildings'
import { layoutBldg, SPAWN } from './ssnLandmarks'

export interface Room extends Box2 {
  id: string
  name: string
  building: string
  level: number
  tall: number
  placement: Confidence
  look: Confidence
  spawn: P3
  outdoor?: true
}

function roomClearOfCore(b: Building): Box2 {
  const inn = inner(b)
  const c = b.core
  if (c.x1 - c.x0 < 0.5) return inn
  const left: Box2 = { x0: inn.x0, x1: c.x0 - 0.25, z0: inn.z0, z1: inn.z1 }
  const right: Box2 = { x0: c.x1 + 0.25, x1: inn.x1, z0: inn.z0, z1: inn.z1 }
  const north: Box2 = { x0: inn.x0, x1: inn.x1, z0: inn.z0, z1: c.z0 - 0.25 }
  const south: Box2 = { x0: inn.x0, x1: inn.x1, z0: c.z1 + 0.25, z1: inn.z1 }
  const area = (r: Box2) => Math.max(0, r.x1 - r.x0) * Math.max(0, r.z1 - r.z0)
  return [left, right, north, south].sort((a, d) => area(d) - area(a))[0]
}

function makeRoom(b: Building, id: string, name: string, level: number): Room {
  const r = roomClearOfCore(b)
  let sx = (r.x0 + r.x1) / 2
  let sz = (r.z0 + r.z1) / 2
  if (level === 0) {
    const d = b.doors[0]
    if (d.side === 's') { sx = Math.min(r.x1 - 1.5, Math.max(r.x0 + 1.5, d.p[0])); sz = r.z1 - 2.6 }
    else if (d.side === 'n') { sx = Math.min(r.x1 - 1.5, Math.max(r.x0 + 1.5, d.p[0])); sz = r.z0 + 2.6 }
    else if (d.side === 'e') { sx = r.x1 - 2.6; sz = Math.min(r.z1 - 1.5, Math.max(r.z0 + 1.5, d.p[2])) }
    else { sx = r.x0 + 2.6; sz = Math.min(r.z1 - 1.5, Math.max(r.z0 + 1.5, d.p[2])) }
  }
  return {
    id, name, building: b.id, level, tall: 1, placement: 'confirmed', look: 'confirmed',
    x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1,
    spawn: [sx, floorY(b, level), sz],
  }
}

export const ROOMS: Room[] = [
  makeRoom(CSE_BLOCK, 'cse-lobby', 'CSE Department SSN', 0),
  makeRoom(CSE_BLOCK, 'cse-lab', 'CSE Computing Lab', 1),
  makeRoom(IT_BLOCK, 'it-lobby', 'IT Department Atrium', 0),
  makeRoom(IT_BLOCK, 'it-lab', 'IT Systems Lab', 1),
  makeRoom(ECE_BLOCK, 'ece-lobby', 'ECE Department Lobby', 0),
  makeRoom(ECE_BLOCK, 'ece-lab', 'ECE Electronics Lab', 1),
  makeRoom(MECH_BLOCK, 'mech-hall', 'Mechanical Engineering Hall', 0),
  makeRoom(ME_DEPT_BLOCK, 'me-dept-hall', 'M.E Department Hall', 0),
  (() => {
    const base = makeRoom(CIVIL_BLOCK, 'civil-lab', 'Civil & EEE — Civil Wing', 0)
    const mid = (base.x0 + base.x1) / 2
    return { ...base, x1: mid, spawn: [Math.min(mid - 1.5, Math.max(base.x0 + 1.5, base.spawn[0] - 8)), base.spawn[1], base.spawn[2]] as P3 }
  })(),
  (() => {
    const base = makeRoom(CIVIL_BLOCK, 'eee-lobby', 'Civil & EEE — EEE Wing', 0)
    const mid = (base.x0 + base.x1) / 2
    return { ...base, x0: mid, spawn: [Math.max(mid + 1.5, Math.min(base.x1 - 1.5, base.spawn[0] + 8)), base.spawn[1], base.spawn[2]] as P3 }
  })(),
  makeRoom(CIVIL_BLOCK, 'civil-studio', 'Civil & EEE Research Centre', 1),
  makeRoom(CHEM_BLOCK, 'chem-lab', 'Chemical Engineering Lab', 0),
  makeRoom(CHEM_BLOCK, 'chem-upper', 'Process Engineering Floor', 1),
  makeRoom(BIOMED_BLOCK, 'biomed-lab', 'Bio Medical SSN Lab', 0),
  makeRoom(PHYSICS_CHEM_LAB, 'physics-chem-hall', 'Physics & Chemistry Lab', 0),
  makeRoom(FRESHERS_BLOCK, 'freshers-hall', "Fresher's Block Atrium", 0),
  makeRoom(SACE_BLOCK, 'sace-lobby', 'School Of Advanced Career Education', 0),
  makeRoom(SACE_BLOCK, 'sace-hall', 'SACE Seminar Hall', 1),
  makeRoom(SOM_BLOCK, 'som-lobby', 'School Of Management SSN', 0),
  makeRoom(SOM_BLOCK, 'som-hall', 'SoM Case Hall', 1),
  makeRoom(IFOUND, 'ifound-lobby', 'SSN Incubation Foundation (iFound)', 0),
  makeRoom(CENTRAL_LIBRARY, 'library', 'Central Library', 0),
  makeRoom(CENTRAL_LIBRARY, 'library-upper', 'Library Reading Gallery', 1),
  makeRoom(MAIN_AUDITORIUM, 'main-auditorium', 'Main Auditorium SSN', 0),
  makeRoom(MINI_AUDITORIUM, 'mini-auditorium', 'SSN Mini Auditorium', 0),
  makeRoom(MAIN_CANTEEN, 'main-canteen', 'Main Canteen', 0),
  makeRoom(ASHWINS_BLOCK, 'ashwins-store', 'Ashwins Store', 0),
  makeRoom(BOYS_HOSTEL, 'boys-lobby', 'Gents Hostel Lobby', 0),
  makeRoom(BOYS_HOSTEL, 'boys-room', 'Gents Hostel Common & Room', 1),
  makeRoom(GIRLS_HOSTEL, 'girls-lobby', 'Ladies Hostel Lobby', 0),
  makeRoom(INDOOR_STADIUM, 'stadium-courts', 'Sports Complex Courts', 0),
  makeRoom(INDOOR_STADIUM, 'stadium-gym', 'Fitness & Table Tennis Deck', 1),
  makeRoom(SNU_BLOCK, 'snu-lobby', 'Shiv Nadar University Chennai', 0),
  makeRoom(SNU_BLOCK, 'snu-studio', 'SNU Academic Studio', 1),
]

export const roomById = (id: string): Room => {
  const r = ROOMS.find((x) => x.id === id)
  if (!r) throw new Error(`No room "${id}"`)
  return r
}

export interface Passage extends Box2 { id: string; building: string; level: number }
export const PASSAGES: Passage[] = []

export interface InnerDoor {
  id: string; building: string; level: number; p: P3; side: Side; width: number; height: number
  joins: [string, string]
  kind: 'open' | 'door' | 'shut'
}

export const INNER_DOORS: InnerDoor[] = (() => {
  const pairs: [Building, string, string][] = [
    [CSE_BLOCK, 'cse-lobby', 'cse-lab'],
    [IT_BLOCK, 'it-lobby', 'it-lab'],
    [ECE_BLOCK, 'ece-lobby', 'ece-lab'],
    [CIVIL_BLOCK, 'civil-lab', 'civil-studio'],
    [CHEM_BLOCK, 'chem-lab', 'chem-upper'],
    [SACE_BLOCK, 'sace-lobby', 'sace-hall'],
    [SOM_BLOCK, 'som-lobby', 'som-hall'],
    [CENTRAL_LIBRARY, 'library', 'library-upper'],
    [BOYS_HOSTEL, 'boys-lobby', 'boys-room'],
    [INDOOR_STADIUM, 'stadium-courts', 'stadium-gym'],
    [SNU_BLOCK, 'snu-lobby', 'snu-studio'],
  ]
  const out: InnerDoor[] = []
  for (const [b, r0, r1] of pairs) {
    const c = b.core
    const room = roomById(r0)
    const facesSouth = room.z0 >= c.z1 - 0.5
    const facesNorth = room.z1 <= c.z0 + 0.5
    const facesEast = room.x0 >= c.x1 - 0.5
    const side: Side = facesSouth ? 's' : facesNorth ? 'n' : facesEast ? 'e' : 'w'
    const px = side === 'e' ? c.x1 : side === 'w' ? c.x0 : (c.x0 + c.x1) / 2
    const pz = side === 's' ? c.z1 : side === 'n' ? c.z0 : (c.z0 + c.z1) / 2
    out.push({ id: `${b.id}-core-0`, building: b.id, level: 0, p: [px, floorY(b, 0), pz], side: side === 's' ? 'n' : side === 'n' ? 's' : side === 'e' ? 'w' : 'e', width: 2.6, height: 2.5, joins: [r0, `core:${b.id}`], kind: 'open' })
    out.push({ id: `${b.id}-core-1`, building: b.id, level: 1, p: [px, floorY(b, 1), pz], side, width: 2.6, height: 2.5, joins: [`core:${b.id}`, r1], kind: 'open' })
  }
  // Open ground-floor corridor connecting Civil Wing & EEE Wing inside the shared Civil & EEE building.
  const civ = roomById('civil-lab')
  out.push({
    id: 'civil-eee-arch', building: CIVIL_BLOCK.id, level: 0,
    p: [civ.x1, floorY(CIVIL_BLOCK, 0), (civ.z0 + civ.z1) / 2],
    side: 'e', width: 3.4, height: 2.8,
    joins: ['civil-lab', 'eee-lobby'], kind: 'open',
  })
  return out
})()

export interface Flight extends Box2 { id: string; building: string; climbs: Side; y0: number; y1: number; steps: number; tread: number }
function coreFlights(b: Building): Flight[] {
  const c = b.core
  const steps = Math.ceil(b.storey / 2 / 0.175)
  const tread = 0.28
  const len = steps * tread
  const z0 = (c.z0 + c.z1) / 2 - len / 2
  const z1 = z0 + len
  const xa0 = c.x0 + 2.8
  const xa1 = xa0 + 1.5
  const xb0 = xa1 + 0.2
  const xb1 = xb0 + 1.5
  const y0 = floorY(b, 0)
  const ym = y0 + b.storey / 2
  const y1 = floorY(b, 1)
  return [
    { id: `${b.id}-0a`, building: b.id, climbs: 'n', x0: xa0, x1: xa1, z0, z1, y0, y1: ym, steps, tread },
    { id: `${b.id}-0b`, building: b.id, climbs: 's', x0: xb0, x1: xb1, z0, z1, y0: ym, y1, steps, tread },
  ]
}

export const FLIGHTS: Flight[] = [
  ...coreFlights(CSE_BLOCK),
  ...coreFlights(IT_BLOCK),
  ...coreFlights(ECE_BLOCK),
  ...coreFlights(CIVIL_BLOCK),
  ...coreFlights(CHEM_BLOCK),
  ...coreFlights(SACE_BLOCK),
  ...coreFlights(SOM_BLOCK),
  ...coreFlights(CENTRAL_LIBRARY),
  ...coreFlights(BOYS_HOSTEL),
  ...coreFlights(INDOOR_STADIUM),
  ...coreFlights(SNU_BLOCK),
]

const N = 0, E = -Math.PI / 2, W = Math.PI / 2, S = Math.PI
const outsideDoor = (b: Building, dist = 5.5): { spawn: P3; heading: number } => {
  const d = b.doors[0]
  const [ox, oz] = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] }[d.side]
  const heading = { e: W, w: E, s: N, n: S }[d.side]
  return { spawn: [d.p[0] + ox * dist, BASE, d.p[2] + oz * dist], heading }
}

const staff = layoutBldg('staff-quarters').bbox
const gh5 = layoutBldg('gents-hostel-5').bbox

/** 34 exact outdoor stops aligned 1-to-1 with the official SSN Campus Map (`src/data/ssnMapLayout.ts`). */
export const PLACES: Place[] = [
  { id: 'main-gate', name: 'OMR Main Gate', kind: 'gate', spawn: [SPAWN.position[0], BASE, SPAWN.position[2]], heading: SPAWN.heading, confidence: 'confirmed', blurb: 'East entrance off Rajiv Gandhi Salai (OMR), looking straight west down the tree-lined boulevard toward Clock Tower Park.' },
  { id: 'fountain', name: 'Circular Fountain & Bougainvillea Garden', kind: 'open', spawn: [0, BASE, 15.2], heading: N, confidence: 'confirmed', blurb: 'Iconic 360° umbrella fountain framed by radial pavers, teal pergola trellis, wrought-iron lanterns, and billowing bougainvillea arches.' },
  { id: 'sace', name: 'School Of Advanced Career Education', kind: 'academic', ...outsideDoor(SACE_BLOCK), confidence: 'confirmed', blurb: 'SACE right north-west of the OMR Main Gate.' },
  { id: 'ifound', name: 'SSN Incubation Foundation', kind: 'academic', ...outsideDoor(IFOUND), confidence: 'confirmed', blurb: 'iFound startup hub between Main Auditorium and SACE.' },
  { id: 'staff-quarters', name: 'SSN Staff Quarters', kind: 'hostel', spawn: [(staff.x0 + staff.x1) / 2, BASE, staff.z0 - 6], heading: S, confidence: 'confirmed', blurb: 'Quiet residential wing along the north-east campus edge.' },
  { id: 'main-auditorium', name: 'Main Auditorium SSN', kind: 'other', ...outsideDoor(MAIN_AUDITORIUM), confidence: 'confirmed', blurb: 'Grand hall for convocations, Instincts finals, and farewell evenings.' },
  { id: 'main-canteen', name: 'Main Canteen', kind: 'food', ...outsideDoor(MAIN_CANTEEN), confidence: 'confirmed', blurb: 'Dosai, egg puffs, and filter coffee right beside the Sports Complex.' },
  { id: 'som', name: 'School Of Management SSN', kind: 'academic', ...outsideDoor(SOM_BLOCK), confidence: 'confirmed', blurb: 'Management campus perched between Central Library and Main Auditorium.' },
  { id: 'alumni-avenue', name: 'Alumni Avenue', kind: 'open', spawn: [116, BASE, -35], heading: W, confidence: 'confirmed', blurb: 'Shaded promenade with 32 interactive batch plaques from 1996 to 2027.' },
  { id: 'alumni-tree', name: 'SSN Alumni Memories Tree', kind: 'open', spawn: [278.5, BASE, -82.1], heading: E, confidence: 'confirmed', blurb: 'Grand heritage rain-tree beside Main Auditorium — share & read live memories from every SSN batch.' },
  { id: 'clock-tower', name: 'Clock Tower Park', kind: 'open', spawn: [38.9, BASE, -48.5], heading: N, confidence: 'confirmed', blurb: 'Iconic modern concrete monolith and full stepped circular amphitheatre inside the north-east circular promenade.' },
  { id: 'ashwins', name: 'Ashwins Store', kind: 'food', ...outsideDoor(ASHWINS_BLOCK, 4.5), confidence: 'confirmed', blurb: 'Campus favourite immediately north of Clock Tower Park — puffs, snacks, and cold drinks.' },
  { id: 'library', name: 'Central Library', kind: 'library', spawn: [30.5, BASE, 40.0], heading: N, confidence: 'confirmed', blurb: 'Central Library between CDC and ECE with walkways straight to the Circular Fountain Garden.' },
  { id: 'mechanical', name: 'Mechanical', kind: 'academic', ...outsideDoor(MECH_BLOCK), confidence: 'confirmed', blurb: 'Mechanical workshops right beside the Mech Grounds evening cricket pitch.' },
  { id: 'me-dept', name: 'M.E Department', kind: 'academic', ...outsideDoor(ME_DEPT_BLOCK), confidence: 'confirmed', blurb: 'M.E wing directly west of Mechanical overlooking Mech Grounds.' },
  { id: 'mech-grounds', name: 'Mech Grounds', kind: 'sport', spawn: [-139, BASE, 12], heading: N, confidence: 'confirmed', blurb: 'Open dirt & grass pitch next to Mechanical for golden-hour tennis-ball cricket.' },
  { id: 'cse', name: 'CSE Department SSN', kind: 'academic', ...outsideDoor(CSE_BLOCK), confidence: 'confirmed', blurb: 'Computer Science & Engineering labs south-east of Clock Tower, right next to IT Department.' },
  { id: 'it', name: 'IT Department', kind: 'academic', ...outsideDoor(IT_BLOCK), confidence: 'confirmed', blurb: 'Information Technology block immediately beside CSE Department.' },
  { id: 'oat', name: 'Open Air Theater', kind: 'open', spawn: [122, BASE, 66], heading: N, confidence: 'confirmed', blurb: 'OAT between CSE and Gents Hostel — main stage for Instincts & Invente!' },
  { id: 'gents-hostel', name: 'Gents Hostel', kind: 'hostel', ...outsideDoor(BOYS_HOSTEL), confidence: 'confirmed', blurb: 'Gents Hostel cluster in the south-east sector.' },
  { id: 'gents-hostel-5', name: 'Gents Hostel 5', kind: 'hostel', spawn: [gh5.x0 - 6, BASE, (gh5.z0 + gh5.z1) / 2], heading: E, confidence: 'confirmed', blurb: 'South-eastern wing of the Gents Hostel residential enclave.' },
  { id: 'ece', name: 'Electronics & Communication Engineering', kind: 'academic', ...outsideDoor(ECE_BLOCK), confidence: 'confirmed', blurb: 'Sprawling ECE block south of Clock Tower & Mechanical.' },
  { id: 'civil', name: 'Civil & EEE Department SSN', kind: 'academic', ...outsideDoor(CIVIL_BLOCK), confidence: 'confirmed', blurb: 'Shared 5-storey Civil Engineering, EEE Department & SSN Research Centre building.' },
  { id: 'campus-snacks', name: 'Campus Snacks & Beverages', kind: 'food', spawn: [72.45, BASE, 138.2], heading: S, confidence: 'confirmed', blurb: 'Shaded kiosk between Chemical Engineering and Civil & EEE — puffs, filter coffee, chilled rose milk, and hot Maggi.' },
  { id: 'chemical', name: 'Chemical Engineering', kind: 'academic', ...outsideDoor(CHEM_BLOCK), confidence: 'confirmed', blurb: 'Chemical Engineering block south-east of ECE.' },
  { id: 'biomedical', name: 'Bio Medical SSN', kind: 'academic', ...outsideDoor(BIOMED_BLOCK), confidence: 'confirmed', blurb: 'Biomedical labs south-east of Chemical Engineering.' },
  { id: 'ladies-hostel', name: 'Ladies Hostel', kind: 'hostel', ...outsideDoor(GIRLS_HOSTEL), confidence: 'confirmed', blurb: 'Shaded Ladies Hostel courtyard north-west of Clock Tower.' },
  { id: 'shuttle-complex', name: 'Shuttle Complex (Badminton)', kind: 'sport', spawn: [-91.5, BASE, -103.5], heading: W, confidence: 'confirmed', blurb: 'Two synthetic badminton courts directly opposite Ladies Hostel.' },
  { id: 'indoor-basketball', name: 'Indoor Basketball Stadium', kind: 'sport', spawn: [-122.0, BASE, -105.0], heading: W, confidence: 'confirmed', blurb: 'Hardwood indoor basketball court behind the Shuttle Complex.' },
  { id: 'campus-gym', name: 'Campus Gym', kind: 'sport', spawn: [-142.5, 4.66, -113.2], heading: Math.PI, confidence: 'confirmed', blurb: 'Glass-fronted top-floor gym overlooking the indoor basketball court.' },
  { id: 'sports-complex', name: 'Sports Complex SSN', kind: 'sport', ...outsideDoor(INDOOR_STADIUM), confidence: 'confirmed', blurb: 'Indoor stadium, courts, and athletics complex in the north-west.' },
  { id: 'freshers-block', name: "Fresher's Block", kind: 'academic', ...outsideDoor(FRESHERS_BLOCK), confidence: 'confirmed', blurb: "First-year Fresher's Block west of M.E Department & Mech Grounds." },
  { id: 'mini-auditorium', name: 'SSN Mini Auditorium', kind: 'other', ...outsideDoor(MINI_AUDITORIUM), confidence: 'confirmed', blurb: 'Intimate seminar hall south of Fresher’s Block overlooking the SW lake.' },
  { id: 'physics-chem-lab', name: 'Physics & Chemistry Lab', kind: 'academic', ...outsideDoor(PHYSICS_CHEM_LAB), confidence: 'confirmed', blurb: 'South-west lakefront science labs beside Mini Auditorium.' },
  { id: 'snu', name: 'Shiv Nadar University', kind: 'academic', ...outsideDoor(SNU_BLOCK), confidence: 'confirmed', blurb: 'SNU Chennai west of Sports Complex, beside the athletics track & Cricket Field.' },
  { id: 'cricket-field', name: 'SSN Cricket Field', kind: 'sport', spawn: [-305, BASE, -27], heading: W, confidence: 'confirmed', blurb: 'Far-west Kalavakkam green cricket oval beside SNU Chennai.' },
  { id: 'football-ground', name: 'Football & Athletics', kind: 'sport', spawn: [-252, BASE, -54], heading: W, confidence: 'confirmed', blurb: 'Athletics track and football oval beside the Sports Complex.' },
  { id: 'basketball-courts', name: 'Basketball Courts', kind: 'sport', spawn: [-136, BASE, -42], heading: W, confidence: 'confirmed', blurb: 'Outdoor basketball and tennis courts north of Mech Grounds.' },
  { id: 'sw-lake', name: 'Kalavakkam Lake', kind: 'open', spawn: [-202, BASE, 62], heading: S, confidence: 'confirmed', blurb: 'Reflective south-west lake shoreline behind Mini Auditorium & Physics/Chem Lab.' },
]
