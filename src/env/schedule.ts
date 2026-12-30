import type { Confidence, Place } from '../types'

/**
 * ILLUSTRATIVE ONLY. SSN + SNU Chennai campus timings are tuned for lively alumni memories:
 * morning gate rush at 8 AM, golden-hour cricket & canteen at 5:30 PM, Clock Tower nights at 9 PM.
 */
export const SCHEDULE_CONFIDENCE: Confidence = 'inferred'
export const SCHEDULE_NOTE = 'Illustrative SSN campus timings, not the official timetable.'

export type PeriodId = 'breakfast' | 'classes-am' | 'lunch' | 'classes-pm' | 'sports' | 'dinner' | 'night'
export type PlaceKind = Place['kind']

export interface Period {
  id: PeriodId
  label: string
  start: number
  end: number
  crowd: Readonly<Record<PlaceKind, number>>
}

export const SCHEDULE: readonly Period[] = [
  { id: 'breakfast', label: 'Morning Rush', start: 7, end: 9,
    crowd: { gate: 0.9, academic: 0.72, hostel: 0.55, food: 0.85, library: 0.15, sport: 0.25, open: 0.62, other: 0.3 } },
  { id: 'classes-am', label: 'Morning classes', start: 9, end: 12.5,
    crowd: { gate: 0.35, academic: 0.95, hostel: 0.15, food: 0.28, library: 0.55, sport: 0.1, open: 0.38, other: 0.4 } },
  { id: 'lunch', label: 'Lunch', start: 12.5, end: 14,
    crowd: { gate: 0.25, academic: 0.35, hostel: 0.35, food: 1, library: 0.3, sport: 0.1, open: 0.58, other: 0.35 } },
  { id: 'classes-pm', label: 'Afternoon classes', start: 14, end: 16.5,
    crowd: { gate: 0.3, academic: 0.85, hostel: 0.2, food: 0.32, library: 0.62, sport: 0.2, open: 0.35, other: 0.4 } },
  { id: 'sports', label: 'Golden Hour Cricket', start: 16.5, end: 19.2,
    crowd: { gate: 0.45, academic: 0.25, hostel: 0.45, food: 0.92, library: 0.4, sport: 1, open: 0.92, other: 0.4 } },
  { id: 'dinner', label: 'Clock Tower Night', start: 19.2, end: 22.5,
    crowd: { gate: 0.18, academic: 0.08, hostel: 0.78, food: 0.75, library: 0.35, sport: 0.18, open: 0.82, other: 0.25 } },
  { id: 'night', label: 'Late night', start: 22.5, end: 7,
    crowd: { gate: 0.05, academic: 0.02, hostel: 0.65, food: 0.05, library: 0.12, sport: 0.02, open: 0.18, other: 0.04 } },
]

export const CHANGEOVER = 0.25

const wrap = (h: number) => ((h % 24) + 24) % 24

function indexAt(hour: number): number {
  const h = wrap(hour)
  const i = SCHEDULE.findIndex((p) => (p.start < p.end ? h >= p.start && h < p.end : h >= p.start || h < p.end))
  return i < 0 ? SCHEDULE.length - 1 : i
}

export const periodAt = (hour: number): Period => SCHEDULE[indexAt(hour)]
export const nextPeriod = (hour: number): Period => SCHEDULE[(indexAt(hour) + 1) % SCHEDULE.length]
export const hoursLeft = (hour: number): number => wrap(periodAt(hour).end - wrap(hour))

export function mealAt(hour: number): 'breakfast' | 'lunch' | 'dinner' | null {
  const { id } = periodAt(hour)
  return id === 'breakfast' || id === 'lunch' || id === 'dinner' ? id : null
}

export function crowdDensity(kind: PlaceKind, hour: number): number {
  const i = indexAt(hour)
  const n = SCHEDULE.length
  const here = SCHEDULE[i].crowd[kind]
  const since = wrap(wrap(hour) - SCHEDULE[i].start)
  const left = hoursLeft(hour)
  const mix = (from: number, to: number, t: number) => Math.min(1, Math.max(0, from + (to - from) * t * t * (3 - 2 * t)))
  if (since < CHANGEOVER) {
    return mix(SCHEDULE[(i + n - 1) % n].crowd[kind], here, 0.5 + since / (2 * CHANGEOVER))
  }
  if (left < CHANGEOVER) return mix(here, SCHEDULE[(i + 1) % n].crowd[kind], 0.5 - left / (2 * CHANGEOVER))
  return here
}
