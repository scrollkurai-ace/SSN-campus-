import {
  ALUMNI_AVENUE_ANCHOR,
  ALUMNI_TREE_ANCHOR,
  BUILDINGS_LAYOUT,
  CAMPUS_BOUNDARY,
  CLOCK_TOWER_HUB,
  CRICKET_FIELD_ANCHOR,
  DASH_LOOP,
  FOUNTAIN_ANCHOR,
  MAIN_GATE_ANCHOR,
  MAP_BOUNDS,
  MECH_GROUNDS_ANCHOR,
  OAT_ANCHOR,
  OFFICIAL_LANDMARKS,
  OUTDOOR_FINDS_LAYOUT,
  OUTER_WORLD_BOUNDS,
  ROAD_SPLINES,
  SSN_OFFICIAL_GEO,
  SW_LAKE,
  TRACK_OVAL_ANCHOR,
  type BuildingLayout,
  type DoorSide,
  type MapBox,
  type MapPoint,
  type MapPoint3,
} from '../data/ssnMapLayout'
import realMap from '../data/ssnRealMap.json'
import type { P2, P3 } from '../types'

/**
 * Typed world wrapper derived strictly from `src/data/ssnMapLayout.ts` (1-to-1 official SSN map
 * + real Kalavakkam OpenStreetMap geometry, origin Clock Tower [0, 0], uniform scale 0.55x).
 */
export interface Box2 {
  x0: number
  x1: number
  z0: number
  z1: number
}
export type Side = DoorSide

export {
  ALUMNI_TREE_ANCHOR,
  CAMPUS_BOUNDARY,
  DASH_LOOP,
  MAP_BOUNDS,
  OFFICIAL_LANDMARKS,
  OUTDOOR_FINDS_LAYOUT,
  OUTER_WORLD_BOUNDS,
  ROAD_SPLINES,
  SSN_OFFICIAL_GEO,
  SW_LAKE,
  TRACK_OVAL_ANCHOR,
}

export const REAL_MAP = realMap
export const ALL_LAYOUT_BUILDINGS: readonly BuildingLayout[] = BUILDINGS_LAYOUT
export const layoutBldg = (id: string): BuildingLayout => {
  const found = BUILDINGS_LAYOUT.find((b) => b.id === id)
  if (!found) throw new Error(`Missing building "${id}" in ssnMapLayout.ts`)
  return found
}

export const SSN_GEO = {
  lat: SSN_OFFICIAL_GEO.lat,
  lon: SSN_OFFICIAL_GEO.lon,
  name: SSN_OFFICIAL_GEO.name,
  shortName: SSN_OFFICIAL_GEO.shortName,
  scale: SSN_OFFICIAL_GEO.scale,
} as const

export const BASE = 0.15
export const WALL = 0.3
export const COURT_Y = 0.14

/** Official map bounds & extended outer world bounds (includes SW Lake & Thiruporur Bypass). */
export const BOUNDARY: Box2 = MAP_BOUNDS
export const OUTER_BOUNDS: Box2 = OUTER_WORLD_BOUNDS
/** Rajiv Gandhi Salai (OMR) runs north-south along the east frontage. */
export const OMR_ROAD_X = SSN_OFFICIAL_GEO.omrHighwayX

export const MAIN_GATE = {
  center: MAIN_GATE_ANCHOR.centroid as unknown as P2,
  rect: MAIN_GATE_ANCHOR.bbox as Box2,
  cabins: MAIN_GATE_ANCHOR.cabins as readonly Box2[],
  height: MAIN_GATE_ANCHOR.archHeightM,
  x: MAIN_GATE_ANCHOR.centroid[0],
  z: MAIN_GATE_ANCHOR.centroid[1],
} as const

/** Player spawns inside the east OMR Main Gate looking west toward Fountain, Alumni Ave, and Clock Tower. */
export const SPAWN = {
  position: MAIN_GATE_ANCHOR.spawn.position as unknown as P3,
  heading: MAIN_GATE_ANCHOR.spawn.heading,
} as const

/** Circular Fountain & Bougainvillea Pergola Hub at [0, 0] (`OSM way/1435780750`). */
export const FOUNTAIN = {
  center: FOUNTAIN_ANCHOR.center as unknown as P2,
  radius: FOUNTAIN_ANCHOR.radius,
  rect: FOUNTAIN_ANCHOR.bbox as Box2,
  jetHeight: FOUNTAIN_ANCHOR.jetHeight,
} as const

/** Iconic modern Clock Tower monolith & circular amphitheatre plaza at [38.9, -65.4] (`clockY = 22.6`). */
export const CLOCK_TOWER = {
  center: CLOCK_TOWER_HUB.center as unknown as P2,
  rect: CLOCK_TOWER_HUB.bbox as Box2,
  height: CLOCK_TOWER_HUB.heightM,
  clockY: CLOCK_TOWER_HUB.clockY,
  apronRadius: 14.4,
} as const

export const ALUMNI_TREE = {
  id: ALUMNI_TREE_ANCHOR.id,
  name: ALUMNI_TREE_ANCHOR.name,
  center: ALUMNI_TREE_ANCHOR.center as unknown as P2,
  rect: ALUMNI_TREE_ANCHOR.bbox as Box2,
} as const

export const CLOCK_TOWER_PARK: Box2 = CLOCK_TOWER_HUB.parkBbox

export const ALUMNI_AVENUE = {
  rect: ALUMNI_AVENUE_ANCHOR.bbox as Box2,
  plaques: ALUMNI_AVENUE_ANCHOR.plaques.map((pl) => ({
    id: pl.id,
    year: pl.year,
    title: pl.title,
    note: pl.note,
    p: pl.p as unknown as P3,
    side: pl.side,
  })),
} as const

/** Open Air Theater (SE of CSE, NW of Gents Hostel — official map pin). */
export const OAT_STAGE = {
  rect: OAT_ANCHOR.stageRect as Box2,
  lawn: OAT_ANCHOR.lawn as Box2,
  center: [
    (OAT_ANCHOR.stageRect.x0 + OAT_ANCHOR.stageRect.x1) / 2,
    (OAT_ANCHOR.stageRect.z0 + OAT_ANCHOR.stageRect.z1) / 2,
  ] as P2,
  facing: OAT_ANCHOR.facing,
} as const

/** Invente Tech Booths lining the Open Air Theater fest lawn. */
export const INVENTE_BOOTHS = [
  { id: 'invente-cse', dept: 'CSE & AI', p: [108, 0, 60] as P3, heading: -Math.PI / 2, color: '#0b3d91' },
  { id: 'invente-ece', dept: 'ECE Robotics', p: [108, 0, 68] as P3, heading: -Math.PI / 2, color: '#1b6ca8' },
  { id: 'invente-chem', dept: 'Chem & Biomed', p: [108, 0, 76] as P3, heading: -Math.PI / 2, color: '#2b7a5e' },
  { id: 'invente-it', dept: 'IT Cloud', p: [136, 0, 60] as P3, heading: Math.PI / 2, color: '#0b3d91' },
  { id: 'invente-eee', dept: 'EEE Power', p: [136, 0, 68] as P3, heading: Math.PI / 2, color: '#d99b26' },
  { id: 'invente-mech', dept: 'Mech & Civil', p: [136, 0, 76] as P3, heading: Math.PI / 2, color: '#a5523f' },
] as const

export const SIDE_STALLS = {
  ashwins: layoutBldg('ashwins').bbox,
  tea: layoutBldg('stall-tea').bbox,
  juice: layoutBldg('stall-juice').bbox,
  store: layoutBldg('campus-store').bbox,
} as const

export const MECH_GROUNDS: Box2 = MECH_GROUNDS_ANCHOR.bbox
export const MECH_GROUNDS_CENTER: P2 = MECH_GROUNDS_ANCHOR.centroid as unknown as P2
export const SNU_ZONE = {
  bbox: layoutBldg('snu').bbox,
  centroid: layoutBldg('snu').centroid as unknown as P2,
} as const

export const SPORTS_ZONES = {
  cricketOval: CRICKET_FIELD_ANCHOR.bbox as Box2,
  cricketCenter: CRICKET_FIELD_ANCHOR.centroid as unknown as P2,
  footballGround: TRACK_OVAL_ANCHOR.footballBbox as Box2,
  footballCenter: TRACK_OVAL_ANCHOR.centroid as unknown as P2,
  basketballCourts: TRACK_OVAL_ANCHOR.basketballCourts.map((c) => ({ id: c.id, ...(c.bbox as Box2) })),
  tennisCourts: TRACK_OVAL_ANCHOR.tennisCourts.map((c) => ({ id: c.id, ...(c.bbox as Box2) })),
  sportsComplex: layoutBldg('sports-complex').bbox,
} as const

export const PARKING_LOT: Box2 = realMap.parking[1].bbox as Box2

const bldgSpec = (id: string, open: number[], storey = 4.0, core?: Box2) => {
  const b = layoutBldg(id)
  return {
    id: b.id,
    name: b.name,
    short: b.short,
    rect: { ...b.bbox },
    storey,
    floors: Math.max(b.floors, ...open.map((l) => l + 1)),
    height: Math.max(b.heightM, (Math.max(...open) + 1) * storey + 0.5),
    open,
    core: core ?? { x0: b.bbox.x0, x1: b.bbox.x0, z0: b.bbox.z1, z1: b.bbox.z1 },
    door: b.door,
    polygon: b.polygon as readonly MapPoint[],
  }
}

const makeCore = (r: Box2, corner: 'nw' | 'ne' | 'sw' | 'se', w = 8.4, d = 7.6): Box2 => {
  const x0 = corner.includes('w') ? r.x0 + 0.35 : r.x1 - 0.35 - w
  const z0 = corner.includes('n') ? r.z0 + 0.35 : r.z1 - 0.35 - d
  return { x0, x1: x0 + w, z0, z1: z0 + d }
}

/** 22 enterable core buildings matching `BUILDINGS_LAYOUT` in `src/data/ssnMapLayout.ts` (Civil & EEE share one building). */
export const SSN_BUILDINGS = {
  sace: bldgSpec('sace', [0, 1], 4.2, makeCore(layoutBldg('sace').bbox, 'nw')),
  ifound: bldgSpec('ifound', [0], 4.8),
  mainAuditorium: bldgSpec('main-auditorium', [0], 7.0),
  canteen: bldgSpec('main-canteen', [0], 4.5),
  som: bldgSpec('som', [0, 1], 4.2, makeCore(layoutBldg('som').bbox, 'nw')),
  ashwins: bldgSpec('ashwins', [0], 4.5),
  library: bldgSpec('central-library', [0, 1], 4.6, makeCore(layoutBldg('central-library').bbox, 'ne')),
  cse: bldgSpec('cse', [0, 1], 4.2, makeCore(layoutBldg('cse').bbox, 'nw')),
  it: bldgSpec('it', [0, 1], 4.2, makeCore(layoutBldg('it').bbox, 'nw')),
  mechanical: bldgSpec('mechanical', [0], 5.0),
  meDept: bldgSpec('me-dept', [0], 4.5),
  ece: bldgSpec('ece', [0, 1], 4.2, makeCore(layoutBldg('ece').bbox, 'se')),
  civil: bldgSpec('civil', [0, 1], 4.2, makeCore(layoutBldg('civil').bbox, 'se')),
  chemical: bldgSpec('chemical', [0, 1], 4.2, makeCore(layoutBldg('chemical').bbox, 'se')),
  biomedical: bldgSpec('biomedical', [0], 4.8),
  boysHostel: bldgSpec('gents-hostel', [0, 1], 3.5, makeCore(layoutBldg('gents-hostel').bbox, 'se')),
  girlsHostel: bldgSpec('ladies-hostel', [0], 4.0),
  indoorStadium: bldgSpec('sports-complex', [0, 1], 4.8, makeCore(layoutBldg('sports-complex').bbox, 'ne')),
  freshersBlock: bldgSpec('freshers-block', [0], 4.5),
  miniAuditorium: bldgSpec('mini-auditorium', [0], 4.8),
  physicsChemLab: bldgSpec('physics-chem-lab', [0], 4.5),
  snu: bldgSpec('snu', [0, 1], 4.2, makeCore(layoutBldg('snu').bbox, 'se')),
} as const

/** Closed 619.8 m Campus Dash loop from `DASH_LOOP` (9 gates, 4 ramps). */
export const RING_ROAD = {
  width: DASH_LOOP.width,
  start: { p: DASH_LOOP.start.p as unknown as P3, heading: DASH_LOOP.start.heading },
  waypoints: DASH_LOOP.waypoints as unknown as readonly P2[],
  gates: DASH_LOOP.gates as unknown as readonly { id: string; p: P2; r: number }[],
  lengthM: DASH_LOOP.lengthM,
} as const

export const SCOOTER_STANDS = [
  { id: 'scooter:gate', p: [442, 0, -14] as P3, heading: Math.PI / 2, color: '#0b3d91' },
  { id: 'scooter:clock', p: [55.5, 0, -65.4] as P3, heading: Math.PI / 2, color: '#d99b26' },
  { id: 'scooter:alumni', p: [150.5, 0, -22] as P3, heading: 0, color: '#1b6ca8' },
  { id: 'scooter:mech', p: [-139, 0, 18] as P3, heading: 0, color: '#a5523f' },
  { id: 'scooter:cricket', p: [-302, 0, -18] as P3, heading: 0, color: '#0f766e' },
] as const

export const DASH_RAMPS = DASH_LOOP.ramps.map((r) => ({
  id: r.id,
  p: r.p as unknown as P3,
  heading: r.heading,
  w: r.w,
  len: r.len,
  h: r.h,
}))

export const TIME_PRESETS = [
  { id: 'morning-rush', label: '8:00 AM Morning Rush', hour: 8, weather: 'clear', fest: false },
  { id: 'golden-hour', label: 'Golden Hour at Clock Tower', hour: 17.5, weather: 'clear', fest: false },
  { id: 'instincts-night', label: 'Instincts Night', hour: 21, weather: 'clear', fest: true },
] as const

export const MAP_VIEW: Box2 = MAP_BOUNDS

export const OUTDOOR_FINDS: readonly { id: string; where: string; kind: 'puff' | 'chai'; x: number; z: number }[] =
  OUTDOOR_FINDS_LAYOUT.map((f) => ({ id: f.id, where: f.where, kind: f.kind, x: f.x, z: f.z }))

/** Start screen camera looking west from the east OMR Main Gate toward Fountain, Alumni Ave, and Clock Tower. */
export const START_CAMERA = {
  from: [448, 12, -4.4] as P3,
  to: [30, 8, -42] as P3,
} as const

export type { MapBox, MapPoint, MapPoint3 }
