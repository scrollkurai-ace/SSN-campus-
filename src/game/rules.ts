import type { ClanId } from './data/clans'
import type { HostelId } from './data/places'
import type { Order } from './data/menu'
import type { Quest, Step } from './data/quests'

/** Pure game rules: no store, no DOM, no three. Covered by tests/game.rules.test.ts. */

export const LEVELS = [
  { at: 0, name: 'Fresher' }, { at: 120, name: 'OMR regular' }, { at: 300, name: 'Lab partner' }, { at: 550, name: 'Canteen regular' }, { at: 900, name: 'Filter coffee pro' },
  { at: 1300, name: 'Club lead' }, { at: 1800, name: 'House pride' }, { at: 2400, name: 'Final year' }, { at: 3200, name: 'Alumni guide' }, { at: 4200, name: 'SSN legend' },
] as const
export interface Level { number: number; name: string; from: number; to: number | null; progress: number }
export function levelFor(xp: number): Level {
  let i = 0
  while (i < LEVELS.length - 1 && xp >= LEVELS[i + 1].at) i++
  const from = LEVELS[i].at, to = LEVELS[i + 1]?.at ?? null
  return { number: i + 1, name: LEVELS[i].name, from, to, progress: to === null ? 1 : (xp - from) / (to - from) }
}

export const WALK_BADGES = [[1000, 'walk-1'], [10_000, 'walk-10'], [42_195, 'walk-42'], [100_000, 'walk-100']] as const
export const WALK_MARKS = [1000, 2500, 5000, 10_000, 15_000, 21_100, 30_000, 42_195, 50_000, 60_000, 75_000, 90_000, 100_000] as const
/** The highest milestone passed so far. */
export const markFor = (metres: number) => WALK_MARKS.filter((m) => m <= metres).at(-1) ?? 0
export const nextMark = (metres: number) => WALK_MARKS.find((m) => m > metres) ?? null

/** Real steps only: jumps from fast travel or a stutter are thrown away. */
export const stepLength = (dx: number, dz: number, dt: number) => {
  const d = Math.hypot(dx, dz)
  return d < 0.0005 || d > Math.max(0.05, dt * 7) ? 0 : d
}

export type Counter = 'clanPoints' | 'metres' | 'tokens' | 'laundryHours'
export type Counters = Record<Counter, number>

export const matches = (step: Step, event: string, value = 0): boolean =>
  (event === step.on || event.startsWith(`${step.on}:`)) && (step.need === undefined || value >= step.need)
export const counterOf = (step: Step): Counter | null => (step.on.startsWith('have:') ? (step.on.slice(5) as Counter) : null)
export const counted = (step: Step, have: Counters): boolean => {
  const c = counterOf(step)
  return c !== null && have[c] >= (step.need ?? 1)
}

/** Position in a quest: undefined not started, 0..n-1 a step, n or more finished. */
export type Progress = Record<string, number>
export const isDone = (q: Quest, p: Progress) => (p[q.id] ?? -1) >= q.steps.length
export const isActive = (q: Quest, p: Progress) => p[q.id] !== undefined && !isDone(q, p)
export const currentStep = (q: Quest, p: Progress): Step | null => (isActive(q, p) ? (q.steps[p[q.id]] ?? null) : null)

const wrap = (h: number) => ((h % 24) + 24) % 24
/** Hours of game time from one clock reading to the next, never backwards. */
export const hoursOn = (from: number, to: number) => wrap(to - from)
/** Late once the hour is past the limit, within half a day of it. Early morning after a 2 pm class still counts as "before". */
/** The light outside, in a word. */
export const lightAt = (hour: number) =>
  hour < 4.5 ? 'Deep night' : hour < 6.5 ? 'Before sunrise' : hour < 11 ? 'Morning' : hour < 15 ? 'Midday' : hour < 17 ? 'Afternoon' : hour < 18.7 ? 'Golden hour' : 'Night'
export const distanceText = (metres: number) => (metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(metres < 10_000 ? 2 : 1)} km`)

// ---------------------------------------------------------------- the game's own save

export type Mode = 'roam' | 'story' | 'tour'
export type MiniId = 'ring' | 'hoops' | 'rally' | 'jali' | 'quiz'
export const MINIS: readonly MiniId[] = ['ring', 'hoops', 'rally', 'jali', 'quiz']
export const PACES = [0, 0.25, 0.5, 1, 4] as const
export const SEASONS = ['winter', 'spring', 'summer', 'monsoon', 'autumn'] as const
export type SeasonId = (typeof SEASONS)[number]

export interface GameSave {
  started: boolean
  /** The quest whose marker is showing. */
  following: string | null
  clan: ClanId | null
  clanPoints: number
  hostel: HostelId
  metres: number
  tokens: string[]
  best: Partial<Record<MiniId, number>>
  /** Game hours played, for things that take time. */
  clock: number
  laundryAt: number | null
  /** Where saplings stand, and the clock when they went in. */
  saplings: { slot: number; at: number }[]
  /** The last meal eaten, so one meal pays once. */
  lastMeal: string
  meals: number
  order: Order | null
  pace: number
  season: SeasonId
  /** Whether Instincts & Invente fest stage is set up on the OAT lawn. */
  fest: boolean
  /** Explore cards that have been tried. */
  outings: string[]
  /** Pocket money from rides. */
  rupees: number
  /** Best lap times in seconds. */
  gigBest: Record<string, number>
  /** null follows the device. */
  calm: boolean | null
  hints: boolean
}
export const MAX_RUPEES = 99_999
export const FRESH: GameSave = {
  started: false, following: null, clan: null, clanPoints: 0, hostel: 'boys', metres: 0, tokens: [], best: {}, clock: 0, laundryAt: null, saplings: [], lastMeal: '', meals: 0, order: null,
  pace: 0.5, season: 'spring', fest: false, outings: [], rupees: 0, gigBest: {}, calm: null, hints: true,
}
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')
const FITS: { [K in keyof GameSave]: (v: unknown) => boolean } = {
  started: (v) => typeof v === 'boolean', fest: (v) => typeof v === 'boolean', hints: (v) => typeof v === 'boolean', following: (v) => v === null || typeof v === 'string',
  clan: (v) => v === null || ['kaveri', 'vaigai', 'palar', 'bhavani'].includes(v as string), hostel: (v) => ['boys', 'girls'].includes(v as string),
  clanPoints: (v) => num(v) && v >= 0, metres: (v) => num(v) && v >= 0, clock: (v) => num(v) && v >= 0, meals: (v) => num(v) && v >= 0, laundryAt: (v) => v === null || num(v),
  rupees: (v) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= MAX_RUPEES, gigBest: (v) => isRecord(v) && Object.values(v).every((n) => num(n) && n > 0),
  tokens: strings, outings: strings, lastMeal: (v) => typeof v === 'string', best: (v) => isRecord(v) && Object.values(v).every(num),
  saplings: (v) => Array.isArray(v) && v.every((s) => isRecord(s) && num(s.slot) && num(s.at)), order: (v) => v === null || (isRecord(v) && Object.values(v).every(num)),
  pace: (v) => (PACES as readonly unknown[]).includes(v), season: (v) => (SEASONS as readonly unknown[]).includes(v), calm: (v) => v === null || typeof v === 'boolean',
}
/** Keeps each field only if it still makes sense, so a damaged save cannot break the game. */
export function restoreGame(raw: unknown): GameSave {
  const from = isRecord(raw) ? raw : {}, out: Record<string, unknown> = { ...FRESH }
  for (const key of Object.keys(FRESH) as (keyof GameSave)[]) if (FITS[key](from[key])) out[key] = from[key]
  return out as unknown as GameSave
}
