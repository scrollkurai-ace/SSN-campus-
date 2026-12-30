import { create } from 'zustand'
import type { P3 } from '../types'

/** Interiors register a lift per building; the game UI shows the menu; choosing a level teleports. */
export interface LiftStop { level: number; label: string; spawn: P3; heading: number }
interface LiftState {
  stops: Record<string, LiftStop[]>
  /** Building whose menu is open. */
  open: string | null
  register: (building: string, stops: LiftStop[]) => void
  show: (building: string | null) => void
}
export const useLift = create<LiftState>()((set) => ({
  stops: {},
  open: null,
  register: (building, stops) => set((s) => ({ stops: { ...s.stops, [building]: stops } })),
  show: (open) => set({ open }),
}))
