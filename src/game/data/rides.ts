import type { P2, P3 } from '../../types'
import { DASH_LOOP, MECH_GROUNDS_ANCHOR } from '../../data/ssnMapLayout'

/** Scooters, ramps, and the 619.8 m Campus Dash loop sourced directly from `src/data/ssnMapLayout.ts`. */
export interface Stand { id: string; p: P3; heading: number; color: string }
export const STANDS: readonly Stand[] = [
  { id: 'scooter:gate', p: [440, 0, -4.4], heading: Math.PI / 2, color: '#0b3d91' },
  { id: 'scooter:clock', p: [55.5, 0, -65.4], heading: Math.PI / 2, color: '#d99b26' },
  { id: 'scooter:dash', p: [146.5, 0, 40.2], heading: 0, color: '#1b6ca8' },
  { id: 'scooter:cricket', p: [-306, 0, -20], heading: 0, color: '#a5523f' },
  { id: 'scooter:mech', p: [MECH_GROUNDS_ANCHOR.centroid[0], 0, 19], heading: 0, color: '#2b7a5e' },
]

/** `p` is the middle of the ramp and `heading` the way to ride up it. Metres. */
export interface Ramp { id: string; p: P3; heading: number; w: number; len: number; h: number }
export const RAMPS: readonly Ramp[] = DASH_LOOP.ramps.map((r) => ({
  id: r.id,
  p: [r.p[0], r.p[1], r.p[2]] as P3,
  heading: r.heading,
  w: r.w,
  len: r.len,
  h: r.h,
}))

export interface Gate { p: P2; r: number }
const wp = DASH_LOOP.waypoints.map((pt) => [pt[0], pt[1]] as P2)
const line: P2[] = [...wp, wp[0]]

/** 18 canteen puffs & filter coffees along the 619.8 m loop (3 airborne past `dash-east`). */
const PICKUPS: P3[] = [
  [150.5, 0.9, 24], [150.5, 0.9, 10],
  [150.5, 1.8, -8], [150.5, 1.9, -11], [150.5, 1.7, -14],
  [150.6, 0.9, -28], [148.5, 0.9, -52], [128, 0.9, -72], [86, 0.9, -89],
  [36, 0.9, -94], [-8, 0.9, -87], [-44, 0.9, -62], [-44, 0.9, -36],
  [-44, 0.9, 10], [-44, 0.9, 30], [-12, 0.9, 41.3], [22, 0.9, 41.1], [96, 0.9, 40.6],
]

export const LAP = {
  title: 'Campus Dash',
  hour: 8,
  start: { p: [DASH_LOOP.start.p[0], DASH_LOOP.start.p[1], DASH_LOOP.start.p[2]] as P3, heading: DASH_LOOP.start.heading, scooter: 'scooter:dash' },
  line,
  gates: [...DASH_LOOP.gates.slice(1).map((g) => ({ p: [g.p[0], g.p[1]] as P2, r: g.r })), { p: [wp[0][0], wp[0][1]] as P2, r: 5.5 }] as Gate[],
  samosas: PICKUPS,
  medals: [42, 55, 78] as [number, number, number],
  pay: [60, 40, 25] as [number, number, number],
  consolation: 10,
}
