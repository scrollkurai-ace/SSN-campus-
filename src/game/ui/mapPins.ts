import { PLACES } from '../../world/rooms'
import { TRAVEL } from '../data/places'
import { toMap } from './mapArt'

/**
 * Clickable pin coordinates (world x, z) mapped 1-to-1 to the official SSN campus map
 * (`1095 × 525 m`), with slight nudges only where neighbors sit < 35 m apart so every pin
 * owns its tap target cleanly.
 */
const PIN: Record<string, readonly [number, number]> = {
  'main-gate': [466, -4],
  fountain: [0, 0],
  sace: [412, -58],
  ifound: [352, -58],
  'staff-quarters': [274, -155],
  'main-auditorium': [246, -84],
  'alumni-tree': [292, -80],
  'main-canteen': [-207, -50],
  som: [181, -72],
  'alumni-avenue': [108, -36],
  'clock-tower': [39, -65],
  ashwins: [0, -61],
  library: [31, 25],
  mechanical: [-83, -8],
  'me-dept': [-114, -36],
  'mech-grounds': [-146, -2],
  cse: [104, 12],
  it: [66, 12],
  oat: [122, 62],
  'gents-hostel': [192, 77],
  'gents-hostel-5': [257, 85],
  ece: [15, 62],
  civil: [35, 156],
  'campus-snacks': [72.45, 144.5],
  chemical: [116, 152],
  biomedical: [172, 158],
  'ladies-hostel': [-38, -110],
  'shuttle-complex': [-108, -104],
  'indoor-basketball': [-146, -98],
  'campus-gym': [-176, -118],
  'sports-complex': [-211, -14],
  'freshers-block': [-186, 20],
  'mini-auditorium': [-184, 62],
  'physics-chem-lab': [-142, 92],
  snu: [-244, 14],
  'cricket-field': [-352, -28],
  'football-ground': [-275, -62],
  'basketball-courts': [-146, -54],
  'sw-lake': [-312, 180],
}

export const PINS = PLACES.map((p) => ({
  id: p.id,
  name: p.name,
  at: toMap(...(PIN[p.id] ?? [p.spawn[0], p.spawn[2]])),
  stop: TRAVEL.find((t) => t.id === p.id)!,
}))

/** Tap radius in CSS pixels. Half of the minimum pin spacing at 600 px (~18.6 px -> 9.3 px). */
const REACH = 24

/** The pin nearest to a point so closely spaced pins keep clean hit zones around their centers. */
export function nearestPin(x: number, y: number, width: number, height: number): string | null {
  let best: string | null = null, least = REACH
  for (const { id, at } of PINS) {
    const d = Math.hypot(at[0] * width - x, at[1] * height - y)
    if (d < least) { least = d; best = id }
  }
  return best
}
