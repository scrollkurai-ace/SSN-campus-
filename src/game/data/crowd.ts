import type { PlaceKind } from '../../env'
import {
  ALUMNI_AVENUE_ANCHOR,
  OAT_ANCHOR,
  OFFICIAL_LANDMARKS,
  TRACK_OVAL_ANCHOR,
} from '../../data/ssnMapLayout'
import type { P2, P3 } from '../../types'
import type { CHATTER, Clip } from './npcs'
import { groundY } from './places'

/** Official-map walking routes, couples, friend groups, and seated students (GPU-instanced, <= 3 draw calls). */
export interface Route { id: string; path: P2[]; walkers: number; speed: number; kind: PlaceKind; run?: boolean; loop?: boolean }

export const ROUTES: readonly Route[] = [
  // Morning rush westward from east OMR Main Gate along the flower-lined boulevard toward Alumni Ave.
  { id: 'omr-rush', kind: 'gate', walkers: 6, speed: 1.45, path: [[450, -4.4], [434, -4.4], [412, -5.0], [386, -8], [340, -17], [310, -24], [220, -34], [190, -33.2], [170, -34]] },
  // Alumni Avenue strolling couples.
  { id: 'alumni-couple-a', kind: 'open', walkers: 2, speed: 0.9, path: [[164, -36], [116, -36], [64, -36], [24, -36]] },
  { id: 'alumni-couple-b', kind: 'open', walkers: 2, speed: 0.85, path: [[26, -33], [80, -33], [140, -33]] },
  // Relaxed strolls along the hedge-lined cardinal walkways into the Circular Fountain & Bougainvillea Garden (clear of pool & pillars).
  { id: 'clock-stroll', kind: 'open', walkers: 3, speed: 0.95, path: [[0, 39.5], [0, 26], [0, 15.2], [0, 7.2]] },
  { id: 'fountain-east', kind: 'open', walkers: 2, speed: 0.9, path: [[21.2, 0], [14.5, 0], [7.2, 0]] },
  { id: 'fountain-west', kind: 'open', walkers: 2, speed: 0.85, path: [[-13.5, 0], [-7.2, 0]] },
  // Central academic spine (CSE/IT, ECE, Civil & EEE, Chemical, Bio Medical).
  { id: 'dept-spine', kind: 'academic', walkers: 5, speed: 1.35, path: [[148, 40.2], [88, 40.2], [63, 40.2], [10, 40.2], [-27, 42], [-27, 82]] },
  { id: 'south-depts', kind: 'academic', walkers: 4, speed: 1.3, path: [[35, 128], [72, 128], [116, 128], [166, 134]] },
  // Food & sports walk linking Main Canteen (beside Sports Complex) and the indoor courts.
  { id: 'canteen-walk', kind: 'food', walkers: 5, speed: 1.35, path: [[-182, -52], [-194, -48], [-194, -42], [-178, -40], [-178, -14], [-196, -8]] },
  // Ashwins Store quick break walk (west of moved Clock Tower [38.9, -65.4] apron).
  { id: 'ashwins-walk', kind: 'food', walkers: 4, speed: 1.25, path: [[14.5, -61], [15.2, -52], [15.2, -43], [26, -42], [38, -42]] },
  // Short stroll linking Fountain south path east to the relocated Central Library.
  { id: 'library-walk', kind: 'library', walkers: 2, speed: 0.9, path: [[14.5, 25], [2.2, 25]] },
  // West lakefront stroll behind Mini Aud & Phys/Chem Lab + SNU Chennai.
  { id: 'lakefront-couple', kind: 'open', walkers: 2, speed: 0.9, path: [[-166, 48], [-166, 70], [-146, 70], [-134, 62]] },
  // Mech Grounds & Sports Complex evening flow.
  { id: 'mech-sports', kind: 'sport', walkers: 4, speed: 1.35, path: [[-34, 12], [-80, 14], [-112, 14], [-139, 18], [-170, 10], [-182, -16]] },
  // Ladies Hostel NW loop.
  { id: 'lh-walk', kind: 'hostel', walkers: 3, speed: 1.2, path: [[-37.5, -92], [-20, -90], [6, -90]] },
  // Fitness jogger loop around Clock Tower Park perimeter.
  { id: 'jog', kind: 'sport', walkers: 4, speed: 2.85, run: true, loop: true, path: [[148, 40.2], [148, -36], [96, -86], [54, -95], [-42, -80], [-42, 40.2]] },
]

export interface Post { p: P3; heading: number; clip: Clip; kind: PlaceKind; talk: keyof typeof CHATTER }
const N = 0, E = -Math.PI / 2, S = Math.PI, W = Math.PI / 2
const g = (x: number, z: number): P3 => [x, groundY(x, z), z]
const chat = (x: number, z: number, kind: PlaceKind, talk: keyof typeof CHATTER, n = 3, turn = 0.4): Post[] =>
  Array.from({ length: n }, (_, i) => {
    const a = turn + (i / n) * Math.PI * 2, r = 0.72
    return { p: g(x + Math.sin(a) * r, z + Math.cos(a) * r), heading: a, clip: i === 0 ? 'talk' : i === 1 ? 'idle' : 'phone', kind, talk } satisfies Post
  })
const pair = (x: number, z: number, heading: number, kind: PlaceKind, talk: keyof typeof CHATTER): Post[] => {
  const dx = Math.cos(heading) * 0.48, dz = -Math.sin(heading) * 0.48
  return [
    { p: g(x - dx, z - dz), heading, clip: 'talk', kind, talk },
    { p: g(x + dx, z + dz), heading, clip: 'idle', kind, talk },
  ]
}

const b0 = TRACK_OVAL_ANCHOR.basketballCourts[0].bbox
const oatC = OAT_ANCHOR.center
const ash = OFFICIAL_LANDMARKS.ashwins.bbox

/** Fest crowd framing the flanks & rear behind the 14 live dancing NPCs on `[114..130, 56..72]`. */
export const FEST_POSTS: readonly Post[] = [
  ...Array.from({ length: 8 }, (_, i): Post => {
    const side = i < 4 ? -1 : 1, idx = i % 4
    const x = oatC[0] + side * (11.5 + (idx % 2) * 1.4)
    const z = OAT_ANCHOR.lawn.z0 + 4.5 + idx * 3.8
    return { p: g(x, z), heading: Math.atan2(x - oatC[0], z - OAT_ANCHOR.stageRect.z1) * 0.5, clip: idx % 2 === 0 ? 'cheer' : 'idle', kind: 'open', talk: 'fest' }
  }),
  ...Array.from({ length: 6 }, (_, i): Post => {
    const x = oatC[0] - 9.0 + i * 3.6
    const z = 74.5 + (i % 2) * 1.6
    return { p: g(x, z), heading: Math.atan2(x - oatC[0], z - OAT_ANCHOR.stageRect.z1) * 0.5, clip: i % 3 === 1 ? 'phone' : 'cheer', kind: 'open', talk: 'fest' }
  }),
]

export const MESS_SEATS: readonly (readonly number[])[] = []
export const DINING_SEATS: readonly (readonly number[])[] = []
export const LIBRARY_SEATS: readonly (readonly number[])[] = []
export const CLASS_SEATS: readonly (readonly number[])[] = []

export const POSTS: readonly Post[] = [
  // Friend groups across official sectors.
  ...chat(88, 32, 'academic', 'class', 3, 0.4),
  ...chat(63, 32, 'academic', 'walk', 3, 1.6),
  ...chat(181, -50, 'academic', 'walk', 2, 1.1),
  ...chat(363, -42, 'academic', 'class', 2, 0.7),
  ...chat(392, -36, 'academic', 'walk', 2, 1.8),
  ...chat(-193.5, -49.5, 'food', 'eat', 4, 0.7),
  ...chat(ash.x1 + 4.8, -56.5, 'food', 'chai', 3, 1.2),
  ...chat(30.5, 39.2, 'library', 'study', 2, 2.2),
  ...chat(39, -45.2, 'open', 'chill', 2, 2.2),
  ...pair(289.8, -77.5, W, 'open', 'chill'),
  ...chat(258, -64, 'open', 'chill', 3, 0.9),
  ...chat(180, 56, 'hostel', 'chill', 3, 1.8),
  ...chat(-37.5, -92, 'hostel', 'chill', 2, 0.4),
  ...chat(-233, -12, 'academic', 'walk', 2, 1.5),
  // Couples on Alumni Avenue, Clock Tower Park & SW lakefront.
  ...pair(52, -35.2, W, 'open', 'chill'),
  ...pair(128, -33, E, 'open', 'chill'),
  ...pair(8.5, 32.5, N, 'open', 'chill'),
  ...pair(7.6, -15.6, N, 'open', 'chill'),
  ...pair(-166, 56, W, 'open', 'chill'),
  // Seated students on open south lawns (clear of south walkway hedges) & hostel lawn.
  { p: g(-5.5, 30.5), heading: S, clip: 'ground', kind: 'open', talk: 'chill' },
  { p: g(-4.2, 31.2), heading: W, clip: 'ground', kind: 'open', talk: 'chill' },
  { p: g(4.8, 29.5), heading: N, clip: 'ground', kind: 'open', talk: 'study' },
  { p: g(180, 59.2), heading: W, clip: 'sit', kind: 'hostel', talk: 'chill' },
  { p: g(180, 60.8), heading: W, clip: 'sit', kind: 'hostel', talk: 'chill' },
  // Basketball Court 1 & Mech Grounds onlookers.
  { p: g((b0.x0 + b0.x1) / 2 - 2, b0.z1 + 3.2), heading: N, clip: 'cheer', kind: 'sport', talk: 'sport' },
  { p: g((b0.x0 + b0.x1) / 2 + 2, b0.z1 + 3.2), heading: N, clip: 'idle', kind: 'sport', talk: 'sport' },
  { p: g(-124, 12), heading: W, clip: 'cheer', kind: 'sport', talk: 'sport' },
  { p: g(-124, 14), heading: W, clip: 'talk', kind: 'sport', talk: 'sport' },
  // Alumni Avenue plaque visitor.
  { p: g(ALUMNI_AVENUE_ANCHOR.plaques[2].p[0], -36.5), heading: N, clip: 'idle', kind: 'open', talk: 'chill' },
]
