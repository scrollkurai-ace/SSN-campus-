/**
 * Lightweight, zero-dependency Supabase REST client for SSN Campus World.
 *
 * Uses ONLY the public project URL and `sb_publishable_*` key sent in the
 * `apikey` header (never `service_role`, and never in `Authorization: Bearer`
 * because publishable keys are not JWTs). Every call fails gracefully when
 * env vars are unset or the user is offline.
 */
import type { ClanId } from './data/clans'

export type PlaqueId = `batch-${number}`

export const ALUMNI_MIN_YEAR = 1996
export const ALUMNI_MAX_YEAR = 2027
export const ALUMNI_YEARS_ASC: readonly number[] = Array.from({ length: ALUMNI_MAX_YEAR - ALUMNI_MIN_YEAR + 1 }, (_, i) => ALUMNI_MIN_YEAR + i)
export const ALUMNI_YEARS_DESC: readonly number[] = [...ALUMNI_YEARS_ASC].reverse()

export type Department =
  | 'CSE'
  | 'IT'
  | 'ECE'
  | 'EEE'
  | 'Mechanical'
  | 'Chemical'
  | 'Biomedical'
  | 'Civil'
  | 'Sciences'
  | 'Alumni'

export const DEPARTMENT_LABELS: Record<Department, string> = {
  CSE: 'CSE',
  IT: 'IT',
  ECE: 'ECE',
  EEE: 'EEE',
  Mechanical: 'Mechanical Engineering',
  Chemical: 'Chemical Engineering',
  Biomedical: 'Biomedical Engineering',
  Civil: 'Civil Engineering',
  Sciences: 'Sciences & Humanities',
  Alumni: 'Alumni / Other',
}

export interface PlaqueMemory {
  id: string
  plaque_id: PlaqueId
  author_name: string
  batch_year: number
  department: Department
  message: string
  created_at: string
}

export interface PlaqueMemoryInput {
  plaque_id: PlaqueId
  author_name: string
  batch_year: number
  department: Department
  message: string
}

export interface DashScore {
  id: string
  player_name: string
  batch_year: number
  house: ClanId | null
  time_seconds: number
  puffs: number
  created_at: string
}

export interface DashScoreInput {
  player_name: string
  batch_year: number
  house: ClanId | null
  time_seconds: number
  puffs: number
}

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, '') ?? ''
const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ?? ''
const TIMEOUT_MS = 8000
const MEMORIES_CACHE_KEY = 'ssn-alumni-memories-cache'

export const CREATOR_MEMORY: PlaqueMemory = {
  id: 'creator-balan-2025',
  plaque_id: 'batch-2025',
  author_name: 'Balan',
  batch_year: 2025,
  department: 'Chemical',
  message: 'Built Back at SSN so every batch from 1996 to 2027 can walk the Kalavakkam campus again. ChemE 2021–2025 forever!',
  created_at: '2025-05-01T12:00:00Z',
}

const SAMPLE_MEMORIES: readonly PlaqueMemory[] = [
  CREATOR_MEMORY,
  { id: 'sample-1996', plaque_id: 'batch-1996', author_name: 'Founding Alumnus', batch_year: 1996, department: 'CSE', message: 'Watching saplings take root across red Kalavakkam earth between morning lectures.', created_at: '2026-01-01T08:00:00Z' },
  { id: 'sample-2000', plaque_id: 'batch-2000', author_name: 'Class of 2000', batch_year: 2000, department: 'IT', message: 'First lab nights before the OMR bus run, fueled by frothy filter coffee.', created_at: '2026-01-02T08:00:00Z' },
  { id: 'sample-2004', plaque_id: 'batch-2004', author_name: 'Class of 2004', batch_year: 2004, department: 'Chemical', message: 'Process flows, distillation columns, lab coats, and the tightest-knit batch on campus.', created_at: '2026-01-03T08:00:00Z' },
  { id: 'sample-2008', plaque_id: 'batch-2008', author_name: 'Class of 2008', batch_year: 2008, department: 'ECE', message: 'Evening breeze at the Clock Tower monolith and long talks beside the bougainvillea arch.', created_at: '2026-01-04T08:00:00Z' },
  { id: 'sample-2012', plaque_id: 'batch-2012', author_name: 'Class of 2012', batch_year: 2012, department: 'Biomedical', message: 'Late-evening sensor prototypes in the lab, then samosas and laughs at Ashwins.', created_at: '2026-01-05T08:00:00Z' },
  { id: 'sample-2016', plaque_id: 'batch-2016', author_name: 'Class of 2016', batch_year: 2016, department: 'Mechanical', message: 'Golden-hour cricket on Mech Grounds and one last farewell inside Main Auditorium.', created_at: '2026-01-06T08:00:00Z' },
]

export function yearFromPlaqueId(plaqueId: PlaqueId): number {
  const num = Number(plaqueId.replace('batch-', ''))
  if (Number.isFinite(num) && num >= ALUMNI_MIN_YEAR && num <= ALUMNI_MAX_YEAR) return Math.round(num)
  return 2025
}

export function plaqueForBatchYear(year: number): PlaqueId {
  const clamped = Math.min(ALUMNI_MAX_YEAR, Math.max(ALUMNI_MIN_YEAR, Math.round(year)))
  return `batch-${clamped}`
}

/** Legacy 6-bucket fallback so live inserts still succeed before running `alumni_1996_2027_migration.sql`. */
function legacyPlaqueBucket(year: number): PlaqueId {
  if (year <= 1998) return 'batch-1996'
  if (year <= 2002) return 'batch-2000'
  if (year <= 2006) return 'batch-2004'
  if (year <= 2010) return 'batch-2008'
  if (year <= 2014) return 'batch-2012'
  return 'batch-2016'
}

function withCreatorMemory(rows: readonly PlaqueMemory[], yearFilter?: number): PlaqueMemory[] {
  const hasRealCreator = rows.some(
    (r) => r.author_name.trim().toLowerCase() === 'balan' && r.department === 'Chemical' && r.batch_year === 2025,
  )
  const includeCreator = !hasRealCreator && (yearFilter === undefined || yearFilter === 2025)
  const out = includeCreator ? [CREATOR_MEMORY, ...rows.filter((r) => r.id !== CREATOR_MEMORY.id)] : [...rows]
  return out
}

function readCachedMemories(): PlaqueMemory[] {
  try {
    const raw = JSON.parse(localStorage.getItem(MEMORIES_CACHE_KEY) ?? 'null')
    if (Array.isArray(raw) && raw.length > 0) return withCreatorMemory(raw as PlaqueMemory[])
  } catch { /* ignore blocked or malformed storage */ }
  return [...SAMPLE_MEMORIES]
}

function writeCachedMemories(rows: readonly PlaqueMemory[]): void {
  try {
    if (rows.length > 0) localStorage.setItem(MEMORIES_CACHE_KEY, JSON.stringify(rows.slice(0, 100)))
  } catch { /* ignore blocked storage */ }
}

export const isSupabaseConfigured = (): boolean => Boolean(SUPABASE_URL && SUPABASE_KEY)

function headers(extra?: Record<string, string>): HeadersInit {
  return {
    apikey: SUPABASE_KEY,
    'Content-Type': 'application/json',
    ...extra,
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!isSupabaseConfigured()) throw new Error('Supabase is not configured in this environment.')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      ...init,
      headers: headers(init.headers as Record<string, string> | undefined),
      signal: controller.signal,
    })
    if (!res.ok) {
      const detail = await res.text().catch(() => '')
      throw new Error(`Supabase ${res.status}: ${detail || res.statusText}`)
    }
    if (res.status === 204) return undefined as T
    return (await res.json()) as T
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchPlaqueMemories(plaqueId?: PlaqueId, limit = 30): Promise<PlaqueMemory[]> {
  const cap = Math.min(100, Math.max(1, limit))
  const yearFilter = plaqueId ? yearFromPlaqueId(plaqueId) : undefined
  const params = new URLSearchParams({
    select: 'id,plaque_id,author_name,batch_year,department,message,created_at',
    order: 'created_at.desc',
    limit: String(cap),
  })
  if (yearFilter !== undefined) params.set('batch_year', `eq.${yearFilter}`)
  try {
    const rows = await request<PlaqueMemory[]>(`plaque_memories?${params.toString()}`)
    return withCreatorMemory(rows, yearFilter)
  } catch {
    const cached = readCachedMemories()
    const filtered = yearFilter !== undefined ? cached.filter((r) => r.batch_year === yearFilter) : cached
    return withCreatorMemory(filtered, yearFilter).slice(0, cap)
  }
}

export async function fetchAllPlaqueMemories(limit = 60): Promise<PlaqueMemory[]> {
  const cap = Math.min(100, Math.max(1, limit))
  const params = new URLSearchParams({
    select: '*',
    order: 'created_at.desc',
    limit: String(cap),
  })
  try {
    const rows = await request<PlaqueMemory[]>(`plaque_memories?${params.toString()}`)
    writeCachedMemories(rows)
    return withCreatorMemory(rows)
  } catch {
    return readCachedMemories().slice(0, cap)
  }
}

export async function postPlaqueMemory(input: PlaqueMemoryInput): Promise<PlaqueMemory> {
  const year = Math.round(input.batch_year)
  const postWith = (plaque_id: PlaqueId) =>
    request<PlaqueMemory[]>('plaque_memories', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        plaque_id,
        author_name: input.author_name.trim(),
        batch_year: year,
        department: input.department,
        message: input.message.trim(),
      }),
    })
  let rows: PlaqueMemory[]
  try {
    rows = await postWith(input.plaque_id)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    const legacy = legacyPlaqueBucket(year)
    if (legacy !== input.plaque_id && /400|403|check|row-level security/i.test(msg)) {
      rows = await postWith(legacy)
    } else {
      throw err
    }
  }
  const saved = rows[0]
  if (saved) writeCachedMemories([saved, ...readCachedMemories().filter((r) => r.id !== saved.id)])
  return saved
}

export function fetchDashLeaderboard(limit = 20): Promise<DashScore[]> {
  const params = new URLSearchParams({
    select: 'id,player_name,batch_year,house,time_seconds,puffs,created_at',
    order: 'time_seconds.asc,puffs.desc,created_at.asc',
    limit: String(Math.min(50, Math.max(1, limit))),
  })
  return request<DashScore[]>(`campus_dash_leaderboard?${params.toString()}`)
}

export async function submitDashScore(input: DashScoreInput): Promise<DashScore> {
  const rows = await request<DashScore[]>('campus_dash_scores', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({
      player_name: input.player_name.trim(),
      batch_year: Math.round(input.batch_year),
      house: input.house,
      time_seconds: Math.round(input.time_seconds * 100) / 100,
      puffs: Math.round(input.puffs),
    }),
  })
  return rows[0]
}
