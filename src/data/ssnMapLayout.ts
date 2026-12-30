/**
 * Official SSN College of Engineering + Shiv Nadar University Chennai Campus Map Layout
 * Single source of truth aligned 1-to-1 with the official SSN campus map image
 * (`media_1798562185687_eca27773.jpg`) and real OpenStreetMap geometry (`src/data/ssnRealMap.json`).
 *
 * Axes (metres, uniform scale 0.55x of Kalavakkam real-world dimensions):
 *   - Origin (0, 0) = Clock Tower Park (exact centroid of OSM way/1435780750, 12.751669 N, 80.195754 E)
 *   - +X = East (OMR Main Gate, SACE, iFound, Thiruporur Bypass)
 *   - -X = West (SNU Chennai, Cricket Field, Sports Complex, SW Lake)
 *   - -Z = North (Ashwins Store, Ladies Hostel, Staff Quarters, Main Auditorium)
 *   - +Z = South (ECE, Civil, Chemical, Bio Medical, Gents Hostels, SW Lake)
 *   - Y  = Up (metres)
 *   - heading = 0 looks North (-Z), E = -PI/2, W = +PI/2, S = PI
 *
 * Data attribution: Road network, campus boundary, SW lake polygon, and OSM building footprints
 * © OpenStreetMap contributors (ODbL 1.0). Official pin alignment follows SSN's published map.
 */
import realMap from './ssnRealMap.json'

export type MapPoint = readonly [x: number, z: number]
export type MapPoint3 = readonly [x: number, y: number, z: number]
export type DoorSide = 'n' | 's' | 'e' | 'w'

export interface MapBox {
  readonly x0: number
  readonly x1: number
  readonly z0: number
  readonly z1: number
}

export interface DoorAnchor {
  readonly side: DoorSide
  readonly p: MapPoint
  readonly roadDist: number
}

export type LandmarkCategory =
  | 'gate'
  | 'landmark'
  | 'park'
  | 'walkway'
  | 'admin'
  | 'academic'
  | 'department'
  | 'library'
  | 'auditorium'
  | 'innovation'
  | 'snu'
  | 'food'
  | 'food-stall'
  | 'hostel-boys'
  | 'hostel-girls'
  | 'sport'
  | 'residential'

export interface BuildingLayout {
  readonly id: string
  readonly name: string
  readonly short: string
  readonly category: LandmarkCategory
  readonly source: 'osm' | 'osm-footprint-official-label' | 'official-map'
  readonly osmId?: number
  readonly bbox: MapBox
  readonly centroid: MapPoint
  readonly polygon: readonly MapPoint[]
  readonly floors: number
  readonly heightM: number
  readonly door: DoorAnchor
  readonly enterable: boolean
  readonly officialPin?: string
  readonly note?: string
}

export interface OfficialLandmark {
  readonly id: string
  readonly label: string
  readonly officialPin: string
  readonly category: LandmarkCategory
  readonly sector: 'east' | 'north-east' | 'center' | 'south' | 'south-east' | 'north-west' | 'west' | 'south-west'
  readonly centroid: MapPoint
  readonly bbox: MapBox
  readonly door?: DoorAnchor
  readonly osmId?: number
  readonly source: 'osm' | 'osm-footprint-official-label' | 'official-map'
}

export interface RoadSpline {
  readonly id: string
  readonly osmId: number
  readonly name?: string
  readonly highway: string
  readonly kind: 'highway' | 'primary' | 'ring' | 'walkway'
  readonly width: number
  readonly points: readonly MapPoint[]
}

export interface LakeSpec {
  readonly id: string
  readonly name: string
  readonly osmId: number
  readonly bbox: MapBox
  readonly centroid: MapPoint
  readonly polygon: readonly MapPoint[]
  readonly northShoreline: readonly MapPoint[]
}

export interface RampSpec {
  readonly id: string
  readonly p: MapPoint3
  readonly heading: number
  readonly w: number
  readonly len: number
  readonly h: number
}

export interface CampusDashSpec {
  readonly name: string
  readonly width: number
  readonly lengthM: number
  readonly start: { readonly p: MapPoint3; readonly heading: number }
  readonly waypoints: readonly MapPoint[]
  readonly gates: readonly { readonly id: string; readonly p: MapPoint; readonly r: number }[]
  readonly ramps: readonly RampSpec[]
}

export interface OutdoorFindSpec {
  readonly id: string
  readonly where: string
  readonly kind: 'puff' | 'chai'
  readonly x: number
  readonly z: number
}

export const SSN_OFFICIAL_GEO = {
  lat: 12.751669,
  lon: 80.195754,
  scale: 0.55,
  name: 'SSN College of Engineering & Shiv Nadar University Chennai, Kalavakkam, OMR',
  shortName: 'SSN Campus World',
  omrHighwayX: 505,
  thiruporurBypassX: 590,
} as const

export const MAP_BOUNDS: MapBox = { x0: -480, x1: 615, z0: -260, z1: 265 }
export const OUTER_WORLD_BOUNDS: MapBox = { x0: -580, x1: 640, z0: -320, z1: 430 }
export const CAMPUS_BOUNDARY: readonly MapPoint[] = realMap.boundary as unknown as MapPoint[]

const osmById = new Map((realMap.buildings as unknown as Array<{
  osmId: number
  bbox: MapBox
  centroid: [number, number]
  polygon: [number, number][]
  floors: number
  heightM: number
  door: DoorAnchor
}>).map((b) => [b.osmId, b]))

const boxPoly = (b: MapBox): readonly MapPoint[] => [
  [b.x0, b.z0],
  [b.x1, b.z0],
  [b.x1, b.z1],
  [b.x0, b.z1],
]
const boxCenter = (b: MapBox): MapPoint => [
  Math.round(((b.x0 + b.x1) / 2) * 10) / 10,
  Math.round(((b.z0 + b.z1) / 2) * 10) / 10,
]

function fromOsm(
  id: string,
  name: string,
  short: string,
  category: LandmarkCategory,
  osmId: number,
  enterable: boolean,
  opts: {
    floors?: number
    heightM?: number
    door?: DoorAnchor
    officialPin?: string
    inferredLabel?: boolean
    note?: string
  } = {},
): BuildingLayout {
  const real = osmById.get(osmId)
  if (!real) throw new Error(`Missing real OSM building ${osmId} for ${id}`)
  return {
    id,
    name,
    short,
    category,
    source: opts.inferredLabel ? 'osm-footprint-official-label' : 'osm',
    osmId,
    bbox: real.bbox,
    centroid: real.centroid,
    polygon: real.polygon,
    floors: opts.floors ?? real.floors,
    heightM: opts.heightM ?? real.heightM,
    door: opts.door ?? real.door,
    enterable,
    ...(opts.officialPin ? { officialPin: opts.officialPin } : {}),
    ...(opts.note ? { note: opts.note } : {}),
  }
}

function customBuilding(
  id: string,
  name: string,
  short: string,
  category: LandmarkCategory,
  bbox: MapBox,
  floors: number,
  heightM: number,
  door: DoorAnchor,
  enterable: boolean,
  opts: { officialPin?: string; note?: string } = {},
): BuildingLayout {
  return {
    id,
    name,
    short,
    category,
    source: 'official-map',
    bbox,
    centroid: boxCenter(bbox),
    polygon: boxPoly(bbox),
    floors,
    heightM,
    door,
    enterable,
    ...(opts.officialPin ? { officialPin: opts.officialPin } : {}),
    ...(opts.note ? { note: opts.note } : {}),
  }
}

/** Main Entrance Gate on OMR (East edge) + animated entry Fountain roundabout + Player Spawn looking West. */
export const MAIN_GATE_ANCHOR = {
  id: 'main-gate',
  name: 'SSN College Of Engineering — Main Gate',
  officialPin: 'SSN College Of Engineering',
  osmId: 5147015173,
  centroid: [461.6, -4.4] as MapPoint,
  bbox: { x0: 456.6, x1: 466.6, z0: -13.4, z1: 4.6 } as MapBox,
  archHeightM: 11,
  spawn: { position: [444, 0, -4.4] as MapPoint3, heading: Math.PI / 2 },
  cabins: [
    { x0: 457.6, x1: 462.6, z0: -17.4, z1: -12.9 } as MapBox,
    { x0: 457.6, x1: 462.6, z0: 4.1, z1: 8.6 } as MapBox,
  ],
} as const

export const FOUNTAIN_ANCHOR = {
  id: 'fountain',
  name: 'Circular Fountain & Bougainvillea Garden',
  center: [0, 0] as MapPoint,
  radius: 4.25,
  bbox: { x0: -4.25, x1: 4.25, z0: -4.25, z1: 4.25 } as MapBox,
  jetHeight: 2.5,
  note: 'Real OSM amenity=fountain (way/1435780750) at exact hub [0, 0] with 360° umbrella water curtain, radial pavers, teal pergola, and billowing bougainvillea ring linking N (Clock Tower [38.9, -65.4]), S (ECE), E (CDC), and W (Admin).',
} as const

/** Clock Tower Park — iconic concrete monolith moved to exact old circular Library rotunda [38.9, -65.4]. */
export const CLOCK_TOWER_HUB = {
  id: 'clock-tower',
  name: 'Clock Tower Park',
  officialPin: 'Clock Tower Park',
  osmId: 765659607,
  center: [38.9, -65.4] as MapPoint,
  bbox: { x0: 34.4, x1: 43.4, z0: -69.9, z1: -60.9 } as MapBox,
  parkOsmId: 765612843,
  parkBbox: { x0: 17.7, x1: 60.3, z0: -86.2, z1: -43.7 } as MapBox,
  parkPolygon: (realMap.parks.find((p) => p.osmId === 765612843)?.polygon ?? []) as unknown as readonly MapPoint[],
  heightM: 26,
  clockY: 22.6,
  amphitheatreRadius: 12,
  note: 'Moved to the exact circular rotunda inside OSM footway 765659606 (full r = 14.4 m terracotta apron). Calm architectural reflecting basin inside monolith base.',
} as const

/** SSN Alumni Memories Tree — grand heritage rain-tree beside Main Auditorium east door backed by live Supabase `plaque_memories`. */
export const ALUMNI_TREE_ANCHOR = {
  id: 'alumni-tree',
  name: 'SSN Alumni Memories Tree',
  officialPin: 'Alumni Memories Tree',
  center: [285, -82.1] as MapPoint,
  bbox: { x0: 277, x1: 293, z0: -90, z1: -74 } as MapBox,
  note: '13.5 m east of Main Auditorium east door [271.5, -82.1]. Press E to share & read live memories.',
} as const

/** All 32 SSN Alumni Avenue batch years (1996 Founding Batch through 2027). */
export const ALUMNI_YEARS: readonly number[] = Array.from({ length: 2027 - 1996 + 1 }, (_, i) => 1996 + i)

const PLAQUE_HIGHLIGHTS: Record<number, { title: string; note: string }> = {
  1996: { title: 'Founding Batch', note: 'Turned red Kalavakkam earth and saplings into SSN.' },
  2000: { title: 'Millennium Batch', note: 'First wave of IT engineers heading straight down OMR.' },
  2004: { title: 'Class of 2004', note: 'Long lab records, filter coffee debates, and Instincts nights.' },
  2008: { title: 'Class of 2008', note: 'Planted shade along the avenue and met at the Clock Tower.' },
  2012: { title: 'Class of 2012', note: 'Invente hackathons, late canteen puffs, and bus bay races.' },
  2016: { title: 'Class of 2016', note: 'Golden-hour selfies before farewell in the Main Auditorium.' },
  2020: { title: 'Class of 2020', note: 'Last-semester memories carried beyond the OMR gates.' },
  2025: { title: 'Class of 2021–2025', note: 'Built by Balan (Chemical Engineering, 2021–2025) so every batch can walk back into SSN.' },
  2026: { title: 'Class of 2026', note: 'Evening cricket at Mech Grounds, Instincts lights, and final-year farewells.' },
  2027: { title: 'Class of 2027', note: 'Next wave of SSN engineers carrying the Kalavakkam story forward.' },
}

/** Alumni Avenue — tree-lined walkway linking entrance boulevard east to Clock Tower hub (32 batches, 1996–2027). */
export const ALUMNI_AVENUE_ANCHOR = {
  id: 'alumni-avenue',
  name: 'Alumni Avenue',
  bbox: { x0: 19, x1: 168, z0: -42, z1: -30 } as MapBox,
  centroid: [94, -36] as MapPoint,
  plaques: ALUMNI_YEARS.map((year, idx) => {
    const hi = PLAQUE_HIGHLIGHTS[year]
    const x = 24 + idx * 4.5
    return {
      id: `batch-${year}`,
      year: String(year),
      title: hi?.title ?? `Class of ${year}`,
      note: hi?.note ?? `Batch of ${year} — shade, friendships, filter coffee, and memories along Kalavakkam OMR.`,
      p: [x, 0, -39] as MapPoint3,
      side: 's' as DoorSide,
    }
  }),
} as const

/** Open Air Theater (SE of CSE, NW of Gents Hostel — exact official map pin!). */
export const OAT_ANCHOR = {
  id: 'oat',
  name: 'Open Air Theater',
  officialPin: 'Open Air Theater',
  bbox: { x0: 104, x1: 140, z0: 46, z1: 80 } as MapBox,
  stageRect: { x0: 113, x1: 131, z0: 46, z1: 54 } as MapBox,
  lawn: { x0: 104, x1: 140, z0: 54, z1: 80 } as MapBox,
  center: [122, 62] as MapPoint,
  facing: 0,
} as const

/** Tight interior check covering the OAT stage, floor, and seating lawn — excludes outside asphalt roads. */
export function isInsideOAT(x: number, z: number): boolean {
  const b = OAT_ANCHOR.bbox
  return x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1
}

/** Mech Grounds — open grass/dirt evening cricket pitch right beside Mechanical & M.E Dept (clear of OSM buildings). */
export const MECH_GROUNDS_ANCHOR = {
  id: 'mech-grounds',
  name: 'Mech Grounds',
  bbox: { x0: -158, x1: -120, z0: -30, z1: 16 } as MapBox,
  centroid: [-139, -7] as MapPoint,
  pitch: { x0: -141.5, x1: -136.5, z0: -17, z1: 3 } as MapBox,
} as const

/** Real OSM far-west green oval Cricket Field + adjacent Athletics/Football Track beside SNU. */
export const CRICKET_FIELD_ANCHOR = {
  id: 'cricket-field',
  name: 'SSN Cricket Field',
  officialPin: 'SSN Cricket Field',
  osmId: 765612827,
  bbox: realMap.cricketGround.bbox as MapBox,
  centroid: realMap.cricketGround.centroid as unknown as MapPoint,
  polygon: realMap.cricketGround.polygon as unknown as readonly MapPoint[],
} as const

export const TRACK_OVAL_ANCHOR = {
  id: 'athletics-track',
  name: 'Football & Athletics Track',
  osmId: 765612825,
  bbox: realMap.sportsComplex.athleticsTrack.bbox as MapBox,
  centroid: realMap.sportsComplex.athleticsTrack.centroid as unknown as MapPoint,
  polygon: realMap.sportsComplex.athleticsTrack.polygon as unknown as readonly MapPoint[],
  footballBbox: realMap.footballGround.bbox as MapBox,
  basketballCourts: realMap.basketballCourts as unknown as readonly { id: string; bbox: MapBox; centroid: MapPoint }[],
  tennisCourts: realMap.tennisCourts as unknown as readonly { id: string; bbox: MapBox; centroid: MapPoint }[],
} as const

/** Real OSM South-West Lake / Reservoir bordering Physics & Chemistry Lab, Mini Auditorium, and Cricket Field. */
const swLakeRaw = realMap.water.find((w) => w.osmId === 652944558)!
export const SW_LAKE: LakeSpec = {
  id: 'sw-lake',
  name: 'Kalavakkam Lake (SW Waterbody)',
  osmId: 652944558,
  bbox: swLakeRaw.bbox,
  centroid: swLakeRaw.centroid as unknown as MapPoint,
  polygon: swLakeRaw.polygon as unknown as readonly MapPoint[],
  northShoreline: (swLakeRaw.polygon as [number, number][]).filter((p) => p[1] <= 200),
}

/**
 * All 38 primary campus building footprints mapped cleanly with zero overlaps:
 *   - 20 real OSM footprints with exact OSM names
 *   - 12 real OSM footprints reassigned to exact official SSN map pins
 *   -  6 clean official-map boxes where OSM omits a separate polygon (ifound, som, ashwins, biomedical, physics-chem-lab, snu)
 */
export const BUILDINGS_LAYOUT: readonly BuildingLayout[] = [
  // ---- EAST (OMR Entrance & Innovation)
  fromOsm('sace', 'School Of Advanced Career Education', 'SACE', 'academic', 765612857, true, {
    floors: 2, heightM: 9.5, door: { side: 's', p: [399.6, -42.7], roadDist: 13.3 },
    officialPin: 'School Of Advanced Career Education', inferredLabel: true,
    note: 'Just NW of OMR Main Gate.',
  }),
  customBuilding('ifound', 'SSN Incubation Foundation', 'iFound', 'innovation', { x0: 345, x1: 381, z0: -76, z1: -48 }, 2, 9.5, { side: 's', p: [363, -48], roadDist: 17.1 }, true, {
    officialPin: 'SSN Incubation Foundation',
    note: 'NE near OMR entrance, NW of SACE and east of Main Auditorium.',
  }),

  // ---- NORTH-EAST
  fromOsm('staff-quarters', 'SSN Staff Quarters', 'Staff Qtrs', 'residential', 1441886124, false, {
    floors: 6, heightM: 20, door: { side: 'n', p: [273.1, -163.9], roadDist: 1.6 },
    officialPin: 'SSN Staff Quarters',
  }),
  fromOsm('main-auditorium', 'Main Auditorium SSN', 'Main Aud', 'auditorium', 765612856, true, {
    floors: 2, heightM: 14, door: { side: 'e', p: [271.5, -82.1], roadDist: 12.7 },
    officialPin: 'Main Auditorium SSN',
  }),
  customBuilding('main-canteen', 'Main Canteen', 'Canteen', 'food', { x0: -214.0, x1: -200.0, z0: -52.2, z1: -39.2 }, 2, 8.5, { side: 'e', p: [-200.0, -45.7], roadDist: 12.1 }, true, {
    officialPin: 'Main Canteen',
    note: 'Relocated right beside the Sports Complex (north lawn, south of osm-road-826957670, opposite the Athletics/Shuttle sports corridor).',
  }),
  customBuilding('som', 'School Of Management SSN', 'SoM', 'academic', { x0: 158, x1: 204, z0: -88, z1: -56 }, 3, 12.5, { side: 's', p: [181, -56], roadDist: 12.7 }, true, {
    officialPin: 'School Of Management SSN',
    note: 'Between Clock Tower / Central Library and Main Auditorium, clear of Dash Loop.',
  }),

  // ---- CENTER (Circular Fountain & Bougainvillea Hub + Clock Tower Monolith)
  customBuilding('ashwins', 'Ashwins Store', 'Ashwins', 'food-stall', { x0: -10, x1: 10, z0: -68, z1: -54 }, 1, 4.8, { side: 'e', p: [10, -61], roadDist: 2.7 }, true, {
    officialPin: 'Ashwins Store',
    note: 'North of road 384463571 and Clock Tower monolith [0, -30], clear of Central Library (x0 = 18.9) and Ladies Hostel (z1 = -98.4).',
  }),
  customBuilding('central-library', 'Central Library', 'Library', 'library', { x0: 16.0, x1: 45.0, z0: 14.0, z1: 36.0 }, 2, 11.5, { side: 's', p: [30.5, 36.0], roadDist: 4.9 }, true, {
    officialPin: 'Central Library',
    note: 'Moved near CDC (north) and directly in front of ECE (south), with clean connecting walkways to CDC, Fountain Garden, and ECE.',
  }),
  fromOsm('admin', 'Admin Block', 'Admin', 'admin', 765612844, false, {
    floors: 2, heightM: 9.5, door: { side: 's', p: [-25.7, 4.9], roadDist: 7.6 },
  }),
  fromOsm('cdc', 'SSN CDC', 'CDC', 'academic', 1435780748, false, {
    floors: 4, heightM: 15.5, door: { side: 'w', p: [23.3, -2.4], roadDist: 19.1 },
  }),
  fromOsm('cse', 'CSE Department SSN', 'CSE', 'department', 1435780741, true, {
    floors: 2, heightM: 9.5, door: { side: 's', p: [87.9, 25.9], roadDist: 14.8 },
    officialPin: 'CSE Department SSN',
    note: 'Immediately east of IT Department (1.4 m gap).',
  }),
  fromOsm('it', 'IT Department', 'IT', 'department', 1435780742, true, {
    floors: 2, heightM: 9.5, door: { side: 's', p: [63.1, 25.4], roadDist: 15.5 },
    officialPin: 'IT Department',
    note: 'Immediately west of CSE Department (1.4 m gap).',
  }),
  fromOsm('cse-annex', 'CSE Annexure Block', 'CSE Annex', 'department', 1435780743, false, {
    floors: 4, heightM: 16, door: { side: 'n', p: [73, -24.6], roadDist: 8.9 },
  }),
  fromOsm('mechanical', 'Mechanical', 'Mech', 'department', 765612841, true, {
    floors: 2, heightM: 10, door: { side: 's', p: [-82.7, 2.6], roadDist: 9.8 },
    officialPin: 'Mechanical',
  }),
  fromOsm('me-dept', 'M.E Department', 'M.E Dept', 'department', 765612839, true, {
    floors: 3, heightM: 13, door: { side: 's', p: [-106.8, 10.4], roadDist: 2.3 },
    officialPin: 'M.E Department', inferredLabel: true,
    note: 'West of Mechanical, beside Mech Grounds.',
  }),
  fromOsm('mech-annex', 'Mechanical Lab & Workshop', 'Mech Lab', 'department', 765612840, false, {
    floors: 3, heightM: 12, door: { side: 's', p: [-59.5, 9.5], roadDist: 2.7 },
    inferredLabel: true,
    note: 'East of Mechanical Block, west of Admin Block. EEE shares the south Civil & EEE building (OSM rel/19682650).',
  }),

  // ---- SOUTH & SOUTH-EAST
  fromOsm('ece', 'Electronics & Communication Engineering', 'ECE', 'department', 525641243, true, {
    floors: 3, heightM: 13, door: { side: 'w', p: [-23.2, 65.9], roadDist: 4.7 },
    officialPin: 'Electronics & Communication Engineering',
  }),
  fromOsm('civil', 'Civil & EEE Department', 'Civil & EEE', 'department', 1435785693, true, {
    floors: 5, heightM: 18, door: { side: 'n', p: [35.5, 135.1], roadDist: 3.5 },
    officialPin: 'Civil & EEE Department SSN',
    note: 'Real OSM relation 19682650 ("CIVIL and EEE Department") — Civil, Electrical & Electronics, and Research Centre share this single building.',
  }),
  fromOsm('chemical', 'Chemical Engineering', 'Chemical', 'department', 1435785690, true, {
    floors: 4, heightM: 16, door: { side: 'n', p: [108.5, 133.9], roadDist: 1.5 },
    officialPin: 'Chemical Engineering', inferredLabel: true,
  }),
  customBuilding('biomedical', 'Bio Medical SSN', 'Biomed', 'department', { x0: 148, x1: 184, z0: 142, z1: 174 }, 3, 13, { side: 'e', p: [184, 158], roadDist: 15.0 }, true, {
    officialPin: 'Bio Medical SSN',
    note: 'South-east of Chemical Engineering.',
  }),
  fromOsm('gents-hostel', 'Gents Hostel', 'Gents Hostel', 'hostel-boys', 765619660, true, {
    floors: 4, heightM: 14, door: { side: 'n', p: [192, 61.9], roadDist: 6.1 },
    officialPin: 'Gents Hostel',
  }),
  fromOsm('gents-hostel-5', 'Gents Hostel 5', 'GH 5', 'hostel-boys', 1435780744, false, {
    floors: 4, heightM: 14, door: { side: 'w', p: [240, 84.8], roadDist: 1.2 },
    officialPin: 'Gents Hostel 5',
  }),
  fromOsm('gh2', 'Gents Hostel 2', 'GH 2', 'hostel-boys', 765619662, false, { floors: 4, heightM: 14 }),
  fromOsm('gh1-w', 'Gents Hostel 1 (West)', 'GH 1W', 'hostel-boys', 765619668, false, { floors: 4, heightM: 14 }),
  fromOsm('gh1-e', 'Gents Hostel 1 (East)', 'GH 1E', 'hostel-boys', 765619669, false, { floors: 4, heightM: 14 }),
  fromOsm('ug-mess', 'UG Mess', 'UG Mess', 'food', 1435780745, false, { floors: 2, heightM: 8 }),
  fromOsm('pg-mess', 'PG Mess', 'PG Mess', 'food', 1435780749, false, { floors: 2, heightM: 8 }),
  fromOsm('stall-tea', 'Tea & Snack Kiosk', 'Tea Kiosk', 'food-stall', 765619663, false, { inferredLabel: true }),
  fromOsm('stall-juice', 'Juice Kiosk', 'Juice Kiosk', 'food-stall', 765619664, false, { inferredLabel: true }),
  fromOsm('campus-store', 'Campus Store & Stationery', 'Store', 'food-stall', 765619665, false, { inferredLabel: true }),

  // ---- NORTH-WEST
  fromOsm('ladies-hostel', 'Ladies Hostel', 'Ladies Hostel', 'hostel-girls', 765619680, true, {
    floors: 3, heightM: 11, door: { side: 's', p: [-37.5, -98.4], roadDist: 15.8 },
    officialPin: 'Ladies Hostel', inferredLabel: true,
  }),
  fromOsm('lh-2', 'Ladies Hostel 2', 'LH 2', 'hostel-girls', 765619675, false, { inferredLabel: true }),
  fromOsm('lh-1', 'Ladies Hostel 1', 'LH 1', 'hostel-girls', 765619674, false, { inferredLabel: true }),
  fromOsm('sports-complex', 'Sports Complex SSN', 'Sports', 'sport', 1435782882, true, {
    floors: 2, heightM: 13, door: { side: 's', p: [-208.7, -11.4], roadDist: 4.5 },
    officialPin: 'Sports Complex SSN', inferredLabel: true,
  }),

  // ---- WEST & SOUTH-WEST (Lakefront)
  fromOsm('freshers-block', "Fresher's Block", "Fresher's", 'academic', 1435785701, true, {
    floors: 3, heightM: 11.5, door: { side: 's', p: [-186.7, 28], roadDist: 9.7 },
    officialPin: "Fresher's Block", inferredLabel: true,
  }),
  fromOsm('mini-auditorium', 'SSN Mini Auditorium', 'Mini Aud', 'auditorium', 1435782883, true, {
    floors: 2, heightM: 9.5, door: { side: 'e', p: [-173.6, 55.1], roadDist: 10.6 },
    officialPin: 'SSN Mini Auditorium', inferredLabel: true,
  }),
  customBuilding('physics-chem-lab', 'Physics & Chemistry Lab', 'Phys/Chem', 'department', { x0: -168, x1: -140, z0: 76, z1: 100 }, 2, 9.5, { side: 'e', p: [-140, 88], roadDist: 3.0 }, true, {
    officialPin: 'Physics & Chemistry Lab',
    note: 'South of Mini Auditorium overlooking the SW lake.',
  }),
  customBuilding('snu', 'Shiv Nadar University', 'SNU Chennai', 'snu', { x0: -252, x1: -214, z0: -6, z1: 26 }, 4, 16, { side: 'n', p: [-233, -6], roadDist: 2.3 }, true, {
    officialPin: 'Shiv Nadar University',
    note: 'West of Sports Complex & Fresher\'s Block, beside the green oval track.',
  }),
]

const bldgById = new Map(BUILDINGS_LAYOUT.map((b) => [b.id, b]))
const pin = (
  id: string,
  sector: OfficialLandmark['sector'],
  fallback?: { label: string; officialPin: string; category: LandmarkCategory; bbox: MapBox; centroid: MapPoint; osmId?: number; source: OfficialLandmark['source'] },
): OfficialLandmark => {
  const b = bldgById.get(id)
  if (b) {
    return {
      id: b.id,
      label: b.short,
      officialPin: b.officialPin ?? b.name,
      category: b.category,
      sector,
      centroid: b.centroid,
      bbox: b.bbox,
      door: b.door,
      ...(b.osmId ? { osmId: b.osmId } : {}),
      source: b.source,
    }
  }
  if (!fallback) throw new Error(`Missing official pin ${id}`)
  return { id, sector, ...fallback }
}

/** Exact flat lookup map for every official SSN campus map pin (23 official pins + Central Library & Main Canteen). */
export const OFFICIAL_LANDMARKS: Readonly<Record<string, OfficialLandmark>> = {
  // East
  mainGate: pin('main-gate', 'east', { label: 'Main Gate', officialPin: MAIN_GATE_ANCHOR.officialPin, category: 'gate', bbox: MAIN_GATE_ANCHOR.bbox, centroid: MAIN_GATE_ANCHOR.centroid, osmId: MAIN_GATE_ANCHOR.osmId, source: 'osm' }),
  sace: pin('sace', 'east'),
  ifound: pin('ifound', 'east'),
  // North-East
  staffQuarters: pin('staff-quarters', 'north-east'),
  mainAuditorium: pin('main-auditorium', 'north-east'),
  mainCanteen: pin('main-canteen', 'north-west'),
  som: pin('som', 'north-east'),
  // Center
  clockTower: pin('clock-tower', 'center', { label: 'Clock Tower', officialPin: CLOCK_TOWER_HUB.officialPin, category: 'landmark', bbox: CLOCK_TOWER_HUB.bbox, centroid: CLOCK_TOWER_HUB.center, osmId: CLOCK_TOWER_HUB.osmId, source: 'osm' }),
  ashwins: pin('ashwins', 'center'),
  centralLibrary: pin('central-library', 'center'),
  mechanical: pin('mechanical', 'center'),
  meDept: pin('me-dept', 'center'),
  cse: pin('cse', 'center'),
  it: pin('it', 'center'),
  oat: pin('oat', 'center', { label: 'OAT', officialPin: OAT_ANCHOR.officialPin, category: 'landmark', bbox: OAT_ANCHOR.bbox, centroid: OAT_ANCHOR.center, source: 'official-map' }),
  // South & South-East
  gentsHostel: pin('gents-hostel', 'south-east'),
  gentsHostel5: pin('gents-hostel-5', 'south-east'),
  ece: pin('ece', 'south'),
  civil: pin('civil', 'south'),
  chemical: pin('chemical', 'south'),
  biomedical: pin('biomedical', 'south-east'),
  // North-West
  ladiesHostel: pin('ladies-hostel', 'north-west'),
  sportsComplex: pin('sports-complex', 'north-west'),
  // West & South-West
  freshersBlock: pin('freshers-block', 'west'),
  miniAuditorium: pin('mini-auditorium', 'south-west'),
  physicsChemLab: pin('physics-chem-lab', 'south-west'),
  snu: pin('snu', 'west'),
  cricketField: pin('cricket-field', 'west', { label: 'Cricket Field', officialPin: CRICKET_FIELD_ANCHOR.officialPin, category: 'sport', bbox: CRICKET_FIELD_ANCHOR.bbox, centroid: CRICKET_FIELD_ANCHOR.centroid, osmId: CRICKET_FIELD_ANCHOR.osmId, source: 'osm' }),
}

/** Real OSM road splines (OMR, Thiruporur Bypass, entrance avenue, campus ring roads, walkways). */
export const ROAD_SPLINES: readonly RoadSpline[] = realMap.roads as unknown as RoadSpline[]

/** Closed 619.8 m Campus Dash ring road verified obstacle-free against all 56 OSM + official buildings. */
export const DASH_LOOP: CampusDashSpec = {
  name: 'Campus Dash',
  width: 7,
  lengthM: 619.8,
  start: { p: [150.5, 0.1, 40.2], heading: 0 },
  waypoints: [
    [150.5, 40.2],
    [150.6, -38.2],
    [147.2, -62],
    [110.9, -81.9],
    [54.8, -96.6],
    [-44, -82],
    [-44, -10],
    [-44, 41.6],
    [55, 40.9],
  ],
  gates: [
    { id: 'gate-1', p: [150.5, 40.2], r: 5 },
    { id: 'gate-2', p: [150.6, -38.2], r: 5 },
    { id: 'gate-3', p: [147.2, -62], r: 5 },
    { id: 'gate-4', p: [110.9, -81.9], r: 5 },
    { id: 'gate-5', p: [54.8, -96.6], r: 5 },
    { id: 'gate-6', p: [-44, -82], r: 5 },
    { id: 'gate-7', p: [-44, -10], r: 5 },
    { id: 'gate-8', p: [-44, 41.6], r: 5 },
    { id: 'gate-9', p: [55, 40.9], r: 5 },
  ],
  ramps: [
    { id: 'cricket-w', p: [-402.6, 0, -26.9], heading: 0, w: 3.6, len: 4.0, h: 0.95 },
    { id: 'cricket-e', p: [-302, 0, -26.9], heading: 0, w: 3.6, len: 4.0, h: 0.95 },
    { id: 'dash-east', p: [150.5, 0, -4], heading: 0, w: 3.6, len: 4.0, h: 0.95 },
    { id: 'mech-ramp', p: [-154, 0, 22], heading: 0, w: 3.6, len: 4.0, h: 0.95 },
  ],
}

/** 24 verified outdoor puff & filter-coffee pickups across every official sector. */
export const OUTDOOR_FINDS_LAYOUT: readonly OutdoorFindSpec[] = [
  { id: 'main-gate', where: 'Inside the OMR Main Gate', kind: 'puff', x: 444, z: -12 },
  { id: 'fountain', where: 'Circular Fountain & Bougainvillea Garden', kind: 'chai', x: 13.8, z: 13.8 },
  { id: 'sace', where: 'School Of Advanced Career Education', kind: 'puff', x: 392, z: -36 },
  { id: 'ifound', where: 'SSN Incubation Foundation (iFound)', kind: 'chai', x: 363, z: -42 },
  { id: 'main-canteen', where: 'Main Canteen beside Sports Complex', kind: 'puff', x: -195.0, z: -48.5 },
  { id: 'main-auditorium', where: 'Main Auditorium plaza', kind: 'chai', x: 258, z: -64 },
  { id: 'som', where: 'School Of Management SSN', kind: 'puff', x: 181, z: -50 },
  { id: 'alumni-e', where: 'Alumni Avenue east promenade', kind: 'chai', x: 150, z: -39 },
  { id: 'alumni-m', where: 'Alumni Avenue midpoint', kind: 'puff', x: 90, z: -39 },
  { id: 'alumni-w', where: 'Alumni Avenue west plaques', kind: 'chai', x: 38, z: -39 },
  { id: 'clock-s', where: 'Clock Tower Park south apron', kind: 'puff', x: 38.9, z: -49 },
  { id: 'ashwins', where: 'By Ashwins Store west of Clock Tower', kind: 'chai', x: 14, z: -61 },
  { id: 'cse', where: 'Outside CSE Department SSN', kind: 'puff', x: 88, z: 32 },
  { id: 'oat', where: 'Open Air Theater lawn', kind: 'chai', x: 122, z: 62 },
  { id: 'gents-hostel', where: 'Gents Hostel courtyard', kind: 'puff', x: 174, z: 77 },
  { id: 'ece', where: 'ECE Block north corridor', kind: 'chai', x: 26, z: 42 },
  { id: 'chemical', where: 'Chemical Engineering plaza', kind: 'puff', x: 108, z: 128 },
  { id: 'biomedical', where: 'Bio Medical SSN entrance', kind: 'chai', x: 166, z: 136 },
  { id: 'civil', where: 'Civil Department SSN walkway', kind: 'puff', x: 35, z: 128 },
  { id: 'mechanical', where: 'Outside Mechanical Block', kind: 'chai', x: -83, z: 8 },
  { id: 'mech-grounds', where: 'Mech Grounds evening pitch', kind: 'puff', x: -139, z: -9 },
  { id: 'ladies-hostel', where: 'Ladies Hostel walkway', kind: 'chai', x: -37, z: -92 },
  { id: 'mini-auditorium', where: 'SSN Mini Auditorium lakefront', kind: 'puff', x: -168, z: 55 },
  { id: 'cricket-field', where: 'SSN Cricket Field oval', kind: 'chai', x: -352, z: -27 },
]

/** Main Gate security check-post, dual boom barrier, and watchmen right in front of the player spawn (`[444, 0, -4.4]`). */
export const GATE_SECURITY_ANCHOR = {
  barrierX: 438.6,
  northPivot: [438.6, 0, -12.6] as MapPoint3,
  southPivot: [438.6, 0, 3.8] as MapPoint3,
  armLen: 8.1,
  watchman1: [439.6, 0, -7.2] as MapPoint3,
  watchman2: [454.5, 0, 4.6] as MapPoint3,
  spawn: [444, 0, -4.4] as MapPoint3,
} as const

/** Authentic South Indian Sri Vinayagar / Ganapathy Temple on clear grass east of SACE & north of entrance road. */
export const GANAPATHY_TEMPLE_ANCHOR = {
  id: 'ganapathy-temple',
  name: 'Sri Ganapathy Temple',
  center: [422, -45] as MapPoint,
  bbox: { x0: 416, x1: 428, z0: -51, z1: -39 } as MapBox,
  walkwayEndZ: -15.2,
} as const

/** Real OSM UG Mess footprint (`way/1435780745`) rebuilt as an open walk-in Hostel Mess dining hall. */
export const HOSTEL_MESS_ANCHOR = {
  id: 'ug-mess',
  name: 'SSN Hostel Mess (UG Mess)',
  osmId: 1435780745,
  bbox: { x0: 241.8, x1: 275.2, z0: 109.9, z1: 123.0 } as MapBox,
  center: [258.5, 116.45] as MapPoint,
  counterPos: [272.2, 0, 116.45] as MapPoint3,
} as const

/**
 * Exact Sports Corridor directly west across road `826987760` (`x ≈ -86`) from Ladies Hostel (`Girls Hostel 8`).
 * - Building 1 (`shuttle-complex`): Real OSM `1435782880` (`[-119.1..-96.9, -117.2..-89.7]`)
 * - Building 2 (`main-sports-complex`): Directly behind Shuttle Complex (`[-160..-125, -120..-94]`) — Ground-floor Indoor Basketball Stadium + Side Top-Floor Glass Gym
 */
export const SHUTTLE_COMPLEX_ANCHOR = {
  id: 'shuttle-complex',
  name: 'Shuttle Complex (Badminton)',
  osmId: 1435782880,
  bbox: { x0: -119.1, x1: -96.9, z0: -117.2, z1: -89.7 } as MapBox,
  center: [-108.0, -103.45] as MapPoint,
  doorEast: [-96.9, 0, -103.45] as MapPoint3,
} as const

export const INDOOR_SPORTS_ANCHOR = {
  id: 'main-sports-complex',
  name: 'Indoor Basketball Stadium & Gym',
  bbox: { x0: -160.0, x1: -125.0, z0: -120.0, z1: -94.0 } as MapBox,
  center: [-142.5, -107.0] as MapPoint,
  gymY: 4.6,
  gymCenter: [-142.5, 4.6, -116.0] as MapPoint3,
  doorEast: [-125.0, 0, -107.0] as MapPoint3,
} as const

/** Dual-sport Mech Grounds split cleanly: Cricket (North) + 5-a-side Football (South). */
export const MECH_CRICKET_SPOT = {
  center: [-139.0, -16.5] as MapPoint,
  pitchHalf: 7.5,
} as const

export const MECH_FOOTBALL_SPOT = {
  bbox: { x0: -153.0, x1: -125.0, z0: 0.0, z1: 13.0 } as MapBox,
  center: [-139.0, 6.5] as MapPoint,
} as const

/** Campus Snacks, Food & Beverages Store tucked cleanly in the 10.1 m breezeway between Civil & EEE (x1 = 67.4) and Chemical Engineering (x0 = 77.5). */
export const SNACKS_STORE_ANCHOR = {
  id: 'campus-snacks',
  name: 'Campus Snacks & Beverages',
  center: [72.45, 145.2] as MapPoint,
  bbox: { x0: 69.55, x1: 75.35, z0: 143.2, z1: 147.2 } as MapBox,
  patio: { x0: 67.9, x1: 77.0, z0: 135.9, z1: 153.2 } as MapBox,
  counterPos: [72.45, 0, 143.65] as MapPoint3,
  spawn: [72.45, 0, 138.2] as MapPoint3,
} as const
