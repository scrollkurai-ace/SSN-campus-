import type { P2 } from '../../types'
import {
  BOUNDARY as BOUNDARY_BOX,
  CAMPUS_BOUNDARY,
  CLOCK_TOWER,
  COURT_Y,
  MAIN_GATE,
  MECH_GROUNDS,
  PARKING_LOT,
  ROAD_SPLINES,
  SIDE_STALLS,
  SPORTS_ZONES,
  SW_LAKE,
  type Box2,
} from '../ssnLandmarks'

/**
 * Official SSN campus map site geometry (metres, scale 0.55x, Clock Tower at [0, 0]).
 * Derived directly from `src/data/ssnMapLayout.ts` (`media_1798562185687_eca27773.jpg`).
 */
export type Rect = Box2
export const rect = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0, x1, z0, z1 })
export const poly = (r: Rect): P2[] => [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]]

export { BOUNDARY_BOX, COURT_Y, MECH_GROUNDS, SW_LAKE }
export const BOUNDARY: P2[] = CAMPUS_BOUNDARY as unknown as P2[]
export const GATE = { x: MAIN_GATE.x, z: MAIN_GATE.z }

export const CLOCK_TOWER_SPOT: P2 = CLOCK_TOWER.center
export const BASKETBALL = SPORTS_ZONES.basketballCourts
export const TENNIS_COURTS = SPORTS_ZONES.tennisCourts
export const CRICKET_OVAL: Box2 = SPORTS_ZONES.cricketOval
export const FOOTBALL_GROUND: Box2 = SPORTS_ZONES.footballGround
export const PARKING: Box2 = PARKING_LOT

export const WATER: { id: string; bbox: Box2; polygon: P2[] }[] = [
  { id: SW_LAKE.id, bbox: SW_LAKE.bbox, polygon: SW_LAKE.polygon as unknown as P2[] },
]
export const PARKS: { id: string; name: string; bbox: Box2; polygon: P2[] }[] = [
  {
    id: 'clock-tower-park',
    name: 'Clock Tower Park',
    bbox: { x0: -25.7, x1: 29.1, z0: -43.5, z1: 39.3 },
    polygon: [[-25.7, -43.5], [29.1, -43.5], [29.1, 39.3], [-25.7, 39.3]],
  },
  {
    id: 'east-lawn',
    name: 'Campus Lawn',
    bbox: { x0: 287, x1: 354, z0: -123, z1: -42 },
    polygon: [[287, -123], [354, -123], [354, -42], [287, -42]],
  },
  {
    id: 'central-lawn',
    name: 'Central Lawn',
    bbox: { x0: -30.5, x1: 153.6, z0: -94, z1: -36.6 },
    polygon: [[-30.5, -94], [153.6, -94], [153.6, -36.6], [-30.5, -36.6]],
  },
]

export const ROADS: Record<string, { width: number; path: P2[] }> = Object.fromEntries(
  ROAD_SPLINES.map((r) => [r.id, { width: r.width, path: r.points as unknown as P2[] }]),
)

export const COURT_RECTS: Record<string, Rect> = {}
export const COURT_TREADS: (Rect & { y: number })[] = []
export const COVERED_RECTS: Rect[] = []

export const SHELLS = {
  tea: SIDE_STALLS.tea,
  juice: SIDE_STALLS.juice,
  store: SIDE_STALLS.store,
  pavilion: rect(-356, -342, 16.5, 23.5),
}

/** Unobstructed flagpole spot SW of Circular Fountain Garden & south of Admin Block. */
export const FLAG_SPOT: P2 = [-16, 16]

export type TreeGroup = 'avenue' | 'park' | 'neem' | 'palm' | 'wall' | 'hostel' | 'median'
const row = (group: TreeGroup, n: number, a: P2, b: P2): [TreeGroup, number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const t = n > 1 ? i / (n - 1) : 0
    return [group, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  })

/** Dense lush Kalavakkam neem, blooming gulmohar, golden cassia, ashoka, and royal palm canopy. */
export const TREES: [TreeGroup, x: number, z: number][] = [
  // Alumni Avenue double flowering canopy framing plaques along z = -42..-30 (north row clear of jog loop).
  ...row('avenue', 13, [22, -46.8], [162, -46.8]),
  ...row('avenue', 13, [22, -27.5], [162, -27.5]),

  // East OMR Main Gate grand avenue — alternating royal palms & blooming gulmohar/cassia canopies!
  ...row('palm', 12, [186, -21], [446, -21]),
  ...row('palm', 12, [186, 11.5], [446, 11.5]),
  ...row('avenue', 7, [205, -24.5], [425, -24.5]),
  ...row('avenue', 7, [205, 15.0], [425, 15.0]),

  // Outer shade framing Circular Fountain & Clock Tower Park (clear of r=14.5 pergola, [0,-30] monolith r=14, & walkways).
  ['avenue', -18, 18], ['avenue', 18, 24],
  ['park', -16, 28], ['park', 19.5, 32],
  ['park', -16, 36], ['park', 24, 16],
  ['park', -24, 12], ['avenue', -18, -32],
  ['park', 18, -38], ['avenue', 18, -22],

  // SACE, iFound, SoM & Main Auditorium lawns (placed well clear of osm-road-1220469457).
  ...row('avenue', 5, [292, -46], [340, -46]),
  ...row('neem', 5, [292, -120], [348, -120]),
  ['park', 392, -38.5], ['park', 412, -38.5], ['avenue', 370, -40.5],
  ['park', 216, -68], ['avenue', 234, -68], ['park', 216, -98],

  // Central Library & north park grove.
  ...row('park', 8, [64, -74], [140, -74]),
  ...row('avenue', 5, [-26, -74], [12, -74]),
  ...row('neem', 4, [18, -96], [62, -96]),

  // CSE, IT, ECE, Mechanical, M.E, Civil & EEE lush corridor shade (leaving IT & CSE entrance signboards clear!).
  ['avenue', 46, 32], ['avenue', 105, 32],
  ...row('park', 4, [-22, 14], [16, 14]),
  ...row('neem', 4, [-98, 12], [-54, 12]),

  // OAT, Gents Hostels, Mech Grounds & Sports Complex borders.
  ...row('hostel', 6, [150, 44], [226, 44]),
  ...row('hostel', 6, [14, -144], [128, -144]),
  ...row('neem', 5, [-168, -28], [-168, 12]),
  ...row('neem', 6, [-408, -60], [-408, 12]),
  ...row('palm', 7, [-298, -94], [-244, -94]),

  // South academic avenue shade (ECE, Civil & EEE, Chemical, Bio Medical).
  ...row('avenue', 6, [0, 124], [66, 124]),
  ...row('park', 6, [82, 124], [144, 124]),
  ...row('neem', 6, [10, 184], [190, 184]),

  // SW Lake shoreline palms & coastal flowering canopy.
  ...row('palm', 7, [-232, 36], [-182, 36]),
  ...row('palm', 6, [-132, 62], [-114, 108]),
  ...row('avenue', 4, [-224, 52], [-194, 52]),
]
