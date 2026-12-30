import { BOUNDARY, CRICKET_OVAL, FOOTBALL_GROUND, MECH_GROUNDS, PARKS, PARKING, poly, rect, type Rect } from './data'
import type { Layer } from './partition'

type Tint = Layer['color']
const LAWN: Tint = [0.62, 0.86, 0.48]
const PARK_LAWN: Tint = [0.56, 0.88, 0.46]
const TURF: Tint = [0.50, 0.82, 0.44]

const soft = (area: Rect | readonly [number, number][], mat: string, color?: Tint): Layer => ({
  poly: 'x0' in area ? poly(area) : area,
  mat,
  color,
  kind: 'soft',
})
const hard = (area: Rect | readonly [number, number][], mat: string, color?: Tint): Layer => ({
  poly: 'x0' in area ? poly(area) : area,
  mat,
  color,
  kind: 'hard',
})

/**
 * Compact base ground layers for instant sweep-line partitioning.
 * All 42 curved OSM road splines, lakes, and court markings render cleanly on top in
 * `osmRoads.ts` / `osmCampus.ts` / `surface.ts` without exploding partition cell count!
 */
export function siteLayers(): Layer[] {
  const out: Layer[] = [
    // Expansive coastal Tamil Nadu green plains beyond the campus envelope.
    { poly: poly(rect(-1500, 1500, -1500, 1500)), mat: 'grass', color: [0.72, 0.80, 0.56], kind: 'far' },
    // Real OSM campus boundary polygon.
    { poly: BOUNDARY, mat: 'grass', color: LAWN, kind: 'soft' },
    // Real OSM parks (Clock Tower Park, East Lawn, Central Library Lawn).
    ...PARKS.map((p) => soft(p.polygon, 'grass', PARK_LAWN)),
    // Real OSM sports grounds & parking lots.
    soft(CRICKET_OVAL, 'grass', TURF),
    soft(FOOTBALL_GROUND, 'grass', TURF),
    soft(MECH_GROUNDS, 'earth', '#ccb58c'),
    hard(PARKING, 'asphalt', [0.86, 0.88, 0.92]),
  ]
  return out
}
