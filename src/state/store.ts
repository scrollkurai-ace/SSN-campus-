import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { P3, Quality, Weather } from '../types'
import { deviceStorage } from './device'

export interface Avatar { skin: string; hair: string; top: string; bottom: string }

const defaultQuality = (): Quality => {
  if (typeof navigator !== 'undefined' && typeof window !== 'undefined') {
    const touch = navigator.maxTouchPoints > 0 || window.matchMedia?.('(pointer: coarse)').matches === true
    const shortEdge = Math.min(window.innerWidth || 1024, window.innerHeight || 768)
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8
    const cores = navigator.hardwareConcurrency ?? 4
    // Mobile phones or constrained memory start on Low (1024 shadows, <=1.5 DPR).
    if ((touch && shortEdge <= 640) || mem <= 4) return 'low'
    // Tablets & standard laptops default to Medium (1536 shadows, <=1.75 DPR).
    if (touch || cores < 8 || (window.innerWidth || 0) < 1440) return 'medium'
    // High-core wide desktops default to High (2048 shadows, <=2.0 DPR).
    return 'high'
  }
  return 'medium'
}

const saved = {
  hour: 8,
  weather: 'clear' as Weather,
  quality: defaultQuality(),
  muted: false,
  view: 'third' as 'first' | 'third',
  avatar: { skin: '#a9744f', hair: '#1d1613', top: '#0b3d91', bottom: '#2b3550' } as Avatar,
  xp: 0,
  badges: [] as string[],
  collected: [] as string[],
  visited: [] as string[],
  questStep: {} as Record<string, number>,
  lastPosition: null as P3 | null,
  /** Which way the visitor was looking at `lastPosition`, and the bicycle they were on. */
  lastHeading: null as number | null,
  lastBicycle: null as string | null,
}
type Saved = typeof saved

interface State extends Saved {
  /** Game hours that pass per real minute; 0 pauses the clock. */
  timeSpeed: number
  tick: (realSeconds: number) => void
  setHour: (hour: number) => void
  set: (patch: Partial<Saved & { timeSpeed: number }>) => void
  addXp: (amount: number) => void
  award: (badge: string) => void
  /** Returns true only the first time an id is collected. */
  collect: (id: string, xp: number) => boolean
  visit: (placeId: string) => void
  advanceQuest: (questId: string) => void
  reset: () => void
}

const wrap = (h: number) => ((h % 24) + 24) % 24
const CHOICES: Partial<Record<keyof Saved, readonly string[]>> = {
  weather: ['clear', 'fog', 'rain'], quality: ['low', 'medium', 'high'], view: ['first', 'third'],
}
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Keeps each saved field only if it still fits. A save that was damaged, or written by another version,
 * would otherwise crash the app on every visit.
 */
export function restore(raw: unknown): Saved {
  const from = isRecord(raw) ? raw : {}
  const fits = (key: keyof Saved, v: unknown): boolean => {
    const usual: unknown = saved[key], choices = CHOICES[key]
    if (choices) return choices.includes(v as string)
    if (key === 'lastPosition') return v === null || (Array.isArray(v) && v.length === 3 && v.every(Number.isFinite))
    if (key === 'lastHeading') return v === null || Number.isFinite(v)
    if (key === 'lastBicycle') return v === null || typeof v === 'string'
    if (key === 'questStep') return isRecord(v) && Object.values(v).every(Number.isFinite)
    if (key === 'avatar') return isRecord(v) && Object.keys(saved.avatar).every((k) => typeof v[k] === 'string')
    if (Array.isArray(usual)) return Array.isArray(v) && v.every((id) => typeof id === 'string')
    return typeof v === typeof usual && (typeof v !== 'number' || Number.isFinite(v))
  }
  const keys = (Object.keys(saved) as (keyof Saved)[]).filter((k) => fits(k, from[k]))
  const kept = { ...saved, ...Object.fromEntries(keys.map((k) => [k, from[k]])) } as Saved
  return { ...kept, hour: wrap(kept.hour) }
}
/** Walls and floors moved between versions 1 and 2, so an old resting place may now be inside one. Progress is kept. */
export const moved = (raw: unknown) => (isRecord(raw) ? { ...raw, lastPosition: null, lastHeading: null, lastBicycle: null } : raw)
const once = (list: string[], id: string) => (list.includes(id) ? list : [...list, id])

export const useGame = create<State>()(
  persist(
    (set, get) => ({
      ...saved,
      timeSpeed: 1,
      tick: (s) => set((g) => ({ hour: wrap(g.hour + (s / 60) * g.timeSpeed) })),
      setHour: (hour) => set({ hour: wrap(hour) }),
      set: (patch) => set(patch),
      addXp: (amount) => set((g) => ({ xp: g.xp + amount })),
      award: (badge) => set((g) => ({ badges: once(g.badges, badge) })),
      collect: (id, xp) => {
        if (get().collected.includes(id)) return false
        set((g) => ({ collected: [...g.collected, id], xp: g.xp + xp }))
        return true
      },
      visit: (id) => set((g) => ({ visited: once(g.visited, id) })),
      advanceQuest: (id) => set((g) => ({ questStep: { ...g.questStep, [id]: (g.questStep[id] ?? 0) + 1 } })),
      reset: () => set({ ...saved }),
    }),
    {
      name: 'ssn-campus-save',
      version: 2,
      storage: deviceStorage(),
      migrate: (raw, from) => (from < 2 ? moved(raw) : raw),
      merge: (raw, current) => ({ ...current, ...restore(raw) }),
      partialize: (g) => Object.fromEntries(Object.keys(saved).map((k) => [k, g[k as keyof Saved]])) as Saved,
    },
  ),
)
